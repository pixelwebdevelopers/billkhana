import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      name: "BillKhana — Multi-Tenant Restaurant POS",
      short_name: "BillKhana",
      description:
        "Cloud & Offline-Ready Restaurant Point of Sale SaaS Platform",
      start_url: "/",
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
