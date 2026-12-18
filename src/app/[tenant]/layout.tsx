import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertOctagon, ArrowLeft } from "lucide-react";
import { getTenantBySlug } from "@/lib/tenant";
import { getTenantSettings } from "@/lib/settings";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string }>;
}): Promise<Metadata> {
  const { tenant: slug } = await params;
  const tenant = await getTenantBySlug(slug);
  if (!tenant) {
    return { title: "Not Found" };
  }

  const settings = await getTenantSettings(
    tenant.id,
    tenant.name,
    tenant.logo_path || ""
  );
  const displayName = settings.restaurant_name || tenant.name;

  return {
    title: `${displayName} — POS`,
    description: `Point of Sale for ${displayName}`,
    manifest: `/api/t/${tenant.slug}/manifest`,
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: displayName.slice(0, 12),
    },
    icons: {
      icon: `/api/t/${tenant.slug}/icon?size=192`,
      apple: `/api/t/${tenant.slug}/icon?size=192`,
    },
  };
}

export default async function TenantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenant: string }>;
}) {
  const { tenant: slug } = await params;
  const tenant = await getTenantBySlug(slug);

  if (!tenant) {
    notFound();
  }

  if (tenant.subscription_status !== "active") {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl bg-white p-8 border border-stone-200 shadow-xl text-center space-y-4">
          <div className="h-14 w-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
            <AlertOctagon className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-stone-900">
            Subscription Inactive
          </h1>
          <p className="text-sm text-stone-600 leading-relaxed">
            The BillKhana POS subscription for{" "}
            <span className="font-semibold text-stone-900">{tenant.name}</span>{" "}
            is currently inactive. Please contact your BillKhana administrator
            to reactivate access.
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to BillKhana
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
