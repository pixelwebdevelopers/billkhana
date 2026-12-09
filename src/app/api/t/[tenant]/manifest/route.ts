import { NextRequest, NextResponse } from "next/server";
import { getTenantBySlug } from "@/lib/tenant";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ tenant: string }> }
) {
  const { tenant: slug } = await context.params;
  const tenant = await getTenantBySlug(slug);
  const name = tenant ? `${tenant.name} — BillKhana POS` : "BillKhana POS";
  const shortName = tenant ? tenant.name.slice(0, 12) : "BillKhana";

  return NextResponse.json(
    {
      name,
      short_name: shortName,
      description: `Offline-ready Point of Sale for ${tenant?.name || "BillKhana"}`,
      start_url: `/${slug}/pos`,
      scope: `/${slug}/`,
      display: "standalone",
      background_color: "#fafaf9",
      theme_color: "#ea580c",
      icons: [
        {
          src: "/icons/icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any maskable",
        },
        {
          src: "/icons/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any maskable",
        },
      ],
    },
    {
      headers: {
        "Content-Type": "application/manifest+json",
      },
    }
  );
}
