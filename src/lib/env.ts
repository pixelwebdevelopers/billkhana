export function getEnv() {
  return {
    DB_HOST: process.env.DB_HOST || "127.0.0.1",
    DB_PORT: Number(process.env.DB_PORT || "3306"),
    DB_USER: process.env.DB_USER || "root",
    DB_PASSWORD: process.env.DB_PASSWORD ?? "",
    DB_NAME: process.env.DB_NAME || "billkhana_saas",
    AUTH_SECRET: process.env.AUTH_SECRET || "",
    SUPER_ADMIN_USERNAME: process.env.SUPER_ADMIN_USERNAME || "superadmin",
    SUPER_ADMIN_PASSWORD: process.env.SUPER_ADMIN_PASSWORD || "superadmin123",
    APP_TIMEZONE: process.env.APP_TIMEZONE || "Asia/Karachi",
    CURRENCY_SYMBOL: process.env.CURRENCY_SYMBOL || "Rs.",
    R2_ACCOUNT_ID: process.env.R2_ACCOUNT_ID || "",
    R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID || "",
    R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY || "",
    R2_BUCKET_NAME: process.env.R2_BUCKET_NAME || "",
    R2_PUBLIC_URL: process.env.R2_PUBLIC_URL || "",
  };
}

export function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "AUTH_SECRET environment variable must be set (min 16 chars) in production."
      );
    }
    return new TextEncoder().encode("dev-only-insecure-secret-change-in-env");
  }
  return new TextEncoder().encode(secret);
}
