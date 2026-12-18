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
  const displayName = settings?.restaurant_name || tenant?.name || "POS";

  // Try to build PNG icon from tenant's custom logo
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
            background: { r: 250, g: 250, b: 249, alpha: 1 },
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
      // Fallback to generated monogram below
    }
  }

  // Fallback: crisp orange rounded icon with tenant initials
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || "BK";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    <rect width="512" height="512" rx="108" fill="#ea580c"/>
    <text x="256" y="310" font-family="Arial, sans-serif" font-size="200" font-weight="800" fill="#ffffff" text-anchor="middle">${initials}</text>
  </svg>`;

  const png = await sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();

  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
