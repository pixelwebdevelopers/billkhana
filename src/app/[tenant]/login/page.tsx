"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Loader2, Store, ArrowLeft } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { InstallPwaButton } from "@/components/InstallPwaButton";

interface PublicTenant {
  id: number;
  slug: string;
  name: string;
  logo_path: string | null;
  subscription_status: "active" | "inactive";
}

export default function TenantLoginPage() {
  const params = useParams<{ tenant: string }>();
  const slug = params.tenant;
  const toast = useToast();

  const [tenant, setTenant] = useState<PublicTenant | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch(`/api/t/${slug}/public`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.tenant) setTenant(data.tenant);
      })
      .catch(() => {});
  }, [slug]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`/api/t/${slug}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Invalid credentials");
        return;
      }
      toast.success(`Signed in as ${data.user.fullName}`);
      const target =
        data.user.role === "admin" ? `/${slug}/admin` : `/${slug}/pos`;
      window.location.assign(target);
    } catch {
      toast.error("Network error while signing in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900 mb-5"
        >
          <ArrowLeft className="h-4 w-4" />
          BillKhana Home
        </Link>

        <div className="rounded-3xl bg-white p-8 shadow-xl border border-stone-200">
          <div className="flex flex-col items-center text-center mb-6">
            {tenant?.logo_path ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={tenant.logo_path}
                alt={tenant.name}
                className="h-16 w-16 rounded-2xl object-cover border border-stone-200 mb-3 shadow-sm"
              />
            ) : (
              <div className="h-16 w-16 rounded-2xl bg-orange-600 text-white flex items-center justify-center mb-3 shadow-lg shadow-orange-600/25">
                <Store className="h-8 w-8" />
              </div>
            )}
            <h1 className="text-xl font-extrabold text-stone-900">
              {tenant?.name || slug}
            </h1>
            <p className="text-xs text-stone-500 mt-1">
              Sign in to access your POS terminal ·{" "}
              <span className="font-mono text-stone-600">/{slug}</span>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">
                Username
              </label>
              <input
                type="text"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin or cashier"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-orange-600 py-3 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50 flex items-center justify-center gap-2 transition"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In
            </button>
          </form>

          <div className="mt-4">
            <InstallPwaButton variant="login" tenantName={tenant?.name} />
          </div>

          <div className="mt-6 pt-4 border-t border-stone-100 text-center text-[11px] text-stone-400">
            Powered by <span className="font-semibold text-stone-600">BillKhana</span> Restaurant POS
          </div>
        </div>
      </div>
    </div>
  );
}
