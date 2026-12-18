import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      id: "/",
      name: "BillKhana POS",
      short_name: "BillKhana",
      description:
        "Cloud & Offline-Ready Point of Sale Platform for Every Business",
      start_url: "/",
      scope: "/",
      display: "standalone",
      background_color: "#f8f0ed",
      theme_color: "#ea580c",
      icons: [
        {
          src: "/icons/icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/icons/icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "maskable",
        },
        {
          src: "/icons/icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any",
        },
        {
          src: "/icons/icon-512.png",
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
