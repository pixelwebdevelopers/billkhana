import { NextRequest, NextResponse } from "next/server";
import { getTenantBySlug } from "@/lib/tenant";
import { getTenantSettings } from "@/lib/settings";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const tenant = await getTenantBySlug(slug);
  const settings = tenant
    ? await getTenantSettings(
        tenant.id,
        tenant.name,
        tenant.logo_path || ""
      )
    : null;

  const displayName = settings?.restaurant_name || tenant?.name || "BillKhana POS";
  const shortName = displayName.slice(0, 12);

  return NextResponse.json(
    {
      id: `/${slug}/`,
      name: displayName,
      short_name: shortName,
      description: `Offline-ready Point of Sale for ${displayName}`,
      start_url: `/${slug}/login`,
      scope: `/${slug}/`,
      display: "standalone",
      background_color: "#f8f0ed",
      theme_color: "#ea580c",
      icons: [
        {
          src: `/api/t/${slug}/icon?size=192`,
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: `/api/t/${slug}/icon?size=192`,
          sizes: "192x192",
          type: "image/png",
          purpose: "maskable",
        },
        {
          src: `/api/t/${slug}/icon?size=512`,
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
        {
          src: `/api/t/${slug}/icon?size=512`,
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    },
    {
      headers: {
        "Content-Type": "application/manifest+json",
        "Cache-Control": "no-cache",
      },
    }
  );
}
