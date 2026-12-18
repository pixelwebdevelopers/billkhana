import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { ToastProvider } from "@/components/ToastProvider";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";

export const metadata: Metadata = {
  title: "BillKhana POS",
  description:
    "Cloud & Offline-First POS with custom business URLs, branding, thermal printing, and automatic sync.",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BillKhana",
  },
};

export const viewport: Viewport = {
  themeColor: "#ea580c",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const hdrs = await headers();
  const tenantSlug = hdrs.get("x-billkhana-tenant");
  const manifestHref = tenantSlug
    ? `/api/t/${tenantSlug}/manifest`
    : "/manifest.webmanifest";

  return (
    <html lang="en">
      <head>
        <link rel="manifest" href={manifestHref} />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__deferredPwaPrompt=e;});`,
          }}
        />
      </head>
      <body className="min-h-screen bg-stone-50 text-stone-900">
        <ServiceWorkerRegistrar />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
