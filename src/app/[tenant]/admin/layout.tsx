"use client";

import React, { useEffect, useState } from "react";
import { useParams, usePathname } from "next/navigation";
import Link from "next/link";
import {
  syncAllPending,
  prewarmRoutesForOffline,
  safeJson,
} from "@/lib/offline-sync";
import { savePosCache } from "@/lib/offline-db";
import {
  LayoutDashboard,
  Package,
  Receipt,
  BarChart3,
  Users,
  UserCog,
  Settings,
  Store,
  LogOut,
  KeyRound,
  Menu,
  X,
  Wallet,
} from "lucide-react";

export default function TenantAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { tenant: slug } = useParams<{ tenant: string }>();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tenantName, setTenantName] = useState(slug);
  const [logoPath, setLogoPath] = useState<string | null>(null);

  useEffect(() => {
    const runSync = () => {
      syncAllPending(slug, true)
        .then((res) => {
          if (res.syncedCount > 0) {
            window.dispatchEvent(
              new CustomEvent("billkhana:synced", { detail: { slug } })
            );
          }
        })
        .catch(() => {});
    };
    window.addEventListener("online", runSync);
    if (navigator.onLine) {
      runSync();
      // Silently keep POS menu, static chunks & offline cache fresh for this business
      prewarmRoutesForOffline(slug).catch(() => {});
      fetch(`/api/t/${slug}/pos/init`)
        .then((r) => (r.ok ? safeJson(r) : null))
        .then((data) => {
          if (data && "products" in data) {
            return savePosCache(slug, data as Parameters<typeof savePosCache>[1]);
          }
        })
        .catch(() => {});
    }
    return () => window.removeEventListener("online", runSync);
  }, [slug]);

  useEffect(() => {
    fetch(`/api/t/${slug}/public`)
      .then((r) => (r.ok ? safeJson<{ tenant?: { name: string; logo_path: string | null } }>(r) : null))
      .then((data) => {
        if (data?.tenant) {
          setTenantName(data.tenant.name);
          setLogoPath(data.tenant.logo_path);
        }
      })
      .catch(() => {});
  }, [slug, pathname]);

  const navItems = [
    { href: `/${slug}/admin`, label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: `/${slug}/admin/products`, label: "Products & Menu", icon: Package },
    { href: `/${slug}/admin/orders`, label: "Orders / Sales", icon: Receipt },
    { href: `/${slug}/admin/reports`, label: "Reports", icon: BarChart3 },
    { href: `/${slug}/admin/expenses`, label: "Expenses", icon: Wallet },
    { href: `/${slug}/admin/customers`, label: "Credit Accounts", icon: Users },
    { href: `/${slug}/admin/users`, label: "Users", icon: UserCog },
    { href: `/${slug}/admin/settings`, label: "Logo & Settings", icon: Settings },
  ];

  async function handleLogout() {
    try {
      localStorage.removeItem(`bk_active_session_${slug}`);
      localStorage.removeItem(`bk_offline_auth_${slug}`);
    } catch {
      // ignore
    }
    try {
      await fetch(`/api/t/${slug}/auth/logout`, { method: "POST" });
    } catch {
      // allow logout even when offline
    }
    window.location.assign(`/${slug}/login`);
  }

  return (
    <div className="min-h-screen flex bg-stone-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 w-64 h-screen bg-stone-900 text-stone-100 flex flex-col transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 shrink-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-stone-800">
          <div className="flex items-center gap-3 min-w-0">
            {logoPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoPath}
                alt={tenantName}
                className="h-11 w-11 rounded-xl object-contain bg-white/10 p-1 shrink-0"
              />
            ) : (
              <div className="h-10 w-10 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0">
                <Store className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="font-bold text-sm text-white truncate">
                {tenantName}
              </div>
              <div className="text-[11px] text-stone-400 font-mono truncate">
                /{slug}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-stone-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-orange-600 text-white shadow-sm"
                    : "text-stone-300 hover:bg-stone-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 p-3 border-t border-stone-800 space-y-1.5">
          <Link
            href={`/${slug}/pos`}
            className="flex items-center gap-3 rounded-xl bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30 px-3.5 py-2.5 text-sm font-semibold transition"
          >
            <Store className="h-4 w-4" />
            Open POS Screen
          </Link>
          <Link
            href={`/${slug}/account/password`}
            className="flex items-center gap-3 rounded-xl text-stone-300 hover:bg-stone-800 hover:text-white px-3.5 py-2 text-sm transition"
          >
            <KeyRound className="h-4 w-4" />
            Change Password
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 rounded-xl text-red-300 hover:bg-red-950/50 hover:text-red-200 px-3.5 py-2 text-sm transition"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print lg:hidden bg-white border-b border-stone-200 px-4 py-2.5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-xl border border-stone-200 p-2 text-stone-700"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="font-bold text-sm text-stone-900 truncate px-2">
            {tenantName}
          </div>
          <Link
            href={`/${slug}/pos`}
            className="rounded-xl bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white"
          >
            POS
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
