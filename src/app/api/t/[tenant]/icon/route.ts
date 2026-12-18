import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { getTenantBySlug } from "@/lib/tenant";
import { getTenantSettings } from "@/lib/settings";
import { getFromR2, isR2Configured } from "@/lib/r2";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const sizeParam = Number(request.nextUrl.searchParams.get("size") || "192");
  const size = sizeParam === 512 ? 512 : 192;

  const tenant = await getTenantBySlug(slug);
  const settings = tenant
    ? await getTenantSettings(
        tenant.id,
        tenant.name,
        tenant.logo_path || ""
      )
    : null;

  const logoPath = settings?.restaurant_logo || tenant?.logo_path || "";

  // Try to build PNG icon from tenant's custom uploaded logo
  if (logoPath) {
    try {
      let rawBuffer: Buffer | null = null;
      if (logoPath.startsWith("/api/r2/") && isR2Configured()) {
        const key = logoPath.replace(/^\/api\/r2\//, "");
        const obj = await getFromR2(key);
        if (obj) rawBuffer = Buffer.from(obj.body);
      } else if (/^https?:\/\//i.test(logoPath)) {
        const res = await fetch(logoPath);
        if (res.ok) {
          rawBuffer = Buffer.from(await res.arrayBuffer());
        }
      }

      if (rawBuffer) {
        const png = await sharp(rawBuffer)
          .resize(size, size, {
            fit: "contain",
            background: { r: 248, g: 240, b: 237, alpha: 1 },
          })
          .png()
          .toBuffer();

        return new NextResponse(new Uint8Array(png), {
          status: 200,
          headers: {
            "Content-Type": "image/png",
            "Cache-Control": "public, max-age=3600",
          },
        });
      }
    } catch {
      // Fallback to default BillKhana icon below
    }
  }

  // Fallback: serve the default BillKhana icon
  const fallbackPath = path.resolve(
    process.cwd(),
    "public",
    "icons",
    `icon-${size}.png`
  );
  const fallbackBytes = fs.readFileSync(fallbackPath);

  return new NextResponse(new Uint8Array(fallbackBytes), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
