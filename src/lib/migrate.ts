import fs from "fs";
import path from "path";
import mysql, { PoolConnection, RowDataPacket } from "mysql2/promise";
import bcrypt from "bcryptjs";
import { getEnv } from "./env";

const LOCK_NAME = "billkhana_saas_migration_lock";

let migrationPromise: Promise<void> | null = null;

/**
 * Ensures the database, schema migrations, default super admin, and demo tenant
 * are initialized. Safe for concurrent calls via MySQL GET_LOCK.
 */
export async function ensureDatabaseReady(): Promise<void> {
  if (!migrationPromise) {
    migrationPromise = runMigrationsAndSeed().catch((err) => {
      migrationPromise = null;
      throw err;
    });
  }
  return migrationPromise;
}

export async function runMigrationsAndSeed(): Promise<void> {
  const env = getEnv();

  if (!/^[a-zA-Z0-9_]+$/.test(env.DB_NAME)) {
    throw new Error(
      `Invalid DB_NAME "${env.DB_NAME}". Only alphanumeric and underscore characters are allowed.`
    );
  }

  let conn: mysql.Connection | null = null;
  let lockAcquired = false;

  try {
    conn = await mysql.createConnection({
      host: env.DB_HOST,
      port: env.DB_PORT,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      multipleStatements: true,
      timezone: "Z",
    });

    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await conn.changeUser({ database: env.DB_NAME });

    const [lockRows] = await conn.query<RowDataPacket[]>(
      "SELECT GET_LOCK(?, 30) AS acquired",
      [LOCK_NAME]
    );
    lockAcquired = Boolean(lockRows[0]?.acquired === 1);
    if (!lockAcquired) {
      throw new Error(
        "Could not acquire database migration lock within 30 seconds."
      );
    }

    await conn.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        filename VARCHAR(255) NOT NULL,
        executed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_migrations_filename (filename)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const migrationsDir = path.resolve(process.cwd(), "migrations");
    if (fs.existsSync(migrationsDir)) {
      const files = fs
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith(".sql"))
        .sort((a, b) => a.localeCompare(b));

      const [appliedRows] = await conn.query<RowDataPacket[]>(
        "SELECT filename FROM migrations"
      );
      const applied = new Set(appliedRows.map((r) => String(r.filename)));

      for (const file of files) {
        if (applied.has(file)) continue;

        const sqlPath = path.join(migrationsDir, file);
        const sql = fs.readFileSync(sqlPath, "utf8").trim();

        await conn.beginTransaction();
        try {
          if (sql.length > 0) {
            await conn.query(sql);
          }
          await conn.execute("INSERT INTO migrations (filename) VALUES (?)", [
            file,
          ]);
          await conn.commit();
          console.log(`[DB] Applied migration ${file}`);
        } catch (err) {
          try {
            await conn.rollback();
          } catch {
            // ignore rollback error if implicit commit happened
          }
          throw new Error(
            `Failed applying migration ${file}: ${
              err instanceof Error ? err.message : String(err)
            }`
          );
        }
      }
    }

    await seedSuperAdmin(conn, env.SUPER_ADMIN_USERNAME, env.SUPER_ADMIN_PASSWORD);
    await seedDemoTenant(conn, env.CURRENCY_SYMBOL);

    console.log("[DB] BillKhana database ready");
  } catch (err) {
    console.error("[DB] Database initialization error:", err);
    throw err;
  } finally {
    if (conn) {
      if (lockAcquired) {
        try {
          await conn.query("SELECT RELEASE_LOCK(?)", [LOCK_NAME]);
        } catch {
          // ignore
        }
      }
      await conn.end();
    }
  }
}

async function seedSuperAdmin(
  conn: mysql.Connection,
  username: string,
  password: string
) {
  const [rows] = await conn.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS cnt FROM super_admins"
  );
  if (Number(rows[0]?.cnt || 0) > 0) return;

  const passwordHash = await bcrypt.hash(password, 10);
  await conn.execute(
    "INSERT INTO super_admins (username, password_hash, full_name, is_active) VALUES (?, ?, ?, 1)",
    [username, passwordHash, "Platform Super Admin"]
  );

  if (password === "superadmin123") {
    console.warn(
      `[DB] Seeded default super admin "${username}" with default password. Change it in production!`
    );
  }
}

async function seedDemoTenant(conn: mysql.Connection, currencySymbol: string) {
  const [rows] = await conn.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS cnt FROM tenants"
  );
  if (Number(rows[0]?.cnt || 0) > 0) return;

  const [res] = await conn.execute<mysql.ResultSetHeader>(
    `INSERT INTO tenants (slug, name, subscription_status, plan_name, owner_name, owner_email, owner_phone)
     VALUES ('demo-kitchen', 'Demo Kitchen', 'active', 'pro', 'Demo Owner', 'demo@billkhana.com', '+92 300 1234567')`
  );
  const tenantId = res.insertId;

  const adminHash = await bcrypt.hash("admin123", 10);
  await conn.execute(
    `INSERT INTO users (tenant_id, username, password_hash, full_name, role, is_active)
     VALUES (?, 'admin', ?, 'Demo Admin', 'admin', 1)`,
    [tenantId, adminHash]
  );

  await seedTenantSettings(conn, tenantId, "Demo Kitchen", currencySymbol);
  await seedTenantSampleCatalog(conn, tenantId);

  console.log('[DB] Seeded demo tenant "demo-kitchen" (admin / admin123).');
}

export async function seedTenantSettings(
  conn: mysql.Connection | PoolConnection,
  tenantId: number,
  restaurantName: string,
  currencySymbol = "Rs."
) {
  const defaults: Record<string, string> = {
    restaurant_name: restaurantName,
    restaurant_address: "",
    restaurant_phone: "",
    restaurant_logo: "",
    receipt_footer: `Thank you for dining with ${restaurantName}! Visit again.`,
    receipt_paper_width: "80",
    receipt_print_mode: "single",
    currency_symbol: currencySymbol || "Rs.",
    tax_percent: "0",
    auto_print: "true",
  };

  for (const [key, value] of Object.entries(defaults)) {
    await conn.execute(
      "INSERT IGNORE INTO tenant_settings (tenant_id, setting_key, setting_value) VALUES (?, ?, ?)",
      [tenantId, key, value]
    );
  }
}

export async function seedTenantSampleCatalog(
  conn: mysql.Connection | PoolConnection,
  tenantId: number
) {
  const categoriesToSeed = [
    { name: "BBQ & Grill", sort_order: 1 },
    { name: "Curry & Rice", sort_order: 2 },
    { name: "Tandoor & Sides", sort_order: 3 },
    { name: "Beverages", sort_order: 4 },
  ];

  const categoryMap = new Map<string, number>();
  for (const cat of categoriesToSeed) {
    const [res] = await conn.execute<mysql.ResultSetHeader>(
      "INSERT INTO categories (tenant_id, name, sort_order, is_active) VALUES (?, ?, ?, 1)",
      [tenantId, cat.name, cat.sort_order]
    );
    categoryMap.set(cat.name, res.insertId);
  }

  const sampleProducts = [
    { cat: "BBQ & Grill", name: "Chicken Tikka Boti (Dozen)", price: 1800 },
    { cat: "BBQ & Grill", name: "Chicken Piece (Leg)", price: 380 },
    { cat: "BBQ & Grill", name: "Malai Tikka (Plate)", price: 250 },
    { cat: "BBQ & Grill", name: "Seekh Kabab (Plate)", price: 150 },
    { cat: "Curry & Rice", name: "Chicken Qorma (Plate)", price: 250 },
    { cat: "Curry & Rice", name: "Chicken Biryani (Plate)", price: 280 },
    { cat: "Curry & Rice", name: "Daal Fry (Plate)", price: 170 },
    { cat: "Tandoor & Sides", name: "Fries (Single)", price: 150 },
    { cat: "Tandoor & Sides", name: "Paratha", price: 60 },
    { cat: "Tandoor & Sides", name: "Roti", price: 35 },
    { cat: "Tandoor & Sides", name: "Raita & Salad", price: 50 },
    { cat: "Beverages", name: "Chai (Cup)", price: 80 },
    { cat: "Beverages", name: "Cold Drink (345ml)", price: 100 },
  ];

  for (let i = 0; i < sampleProducts.length; i++) {
    const p = sampleProducts[i];
    const catId = categoryMap.get(p.cat) ?? null;
    await conn.execute(
      `INSERT INTO products (tenant_id, category_id, name, price, image_path, is_active, sort_order)
       VALUES (?, ?, ?, ?, NULL, 1, ?)`,
      [tenantId, catId, p.name, p.price.toFixed(2), i + 1]
    );
  }
}
