"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Plus,
  Search,
  ExternalLink,
  Copy,
  Edit3,
  Trash2,
  KeyRound,
  LogOut,
  CheckCircle2,
  XCircle,
  Loader2,
  X,
  Store,
  ShoppingBag,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { formatMoney } from "@/lib/money";

interface TenantRow {
  id: number;
  slug: string;
  name: string;
  subscription_status: "active" | "inactive";
  plan_name: string;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
  logo_path: string | null;
  notes: string | null;
  created_at: string;
  user_count: number;
  order_count: number;
  total_revenue: number;
}

interface Stats {
  totalTenants: number;
  activeTenants: number;
  inactiveTenants: number;
  totalPlatformOrders: number;
}

function slugify(str: string) {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export default function SuperAdminDashboardPage() {
  const router = useRouter();
  const toast = useToast();

  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalTenants: 0,
    activeTenants: 0,
    inactiveTenants: 0,
    totalPlatformOrders: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    slug: "",
    plan_name: "standard",
    subscription_status: "active" as "active" | "inactive",
    owner_name: "",
    owner_email: "",
    owner_phone: "",
    notes: "",
    admin_username: "admin",
    admin_password: "",
    seed_sample_menu: true,
  });

  // Edit modal
  const [editTarget, setEditTarget] = useState<TenantRow | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Reset password modal
  const [pwTarget, setPwTarget] = useState<TenantRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<TenantRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadTenants = useCallback(async () => {
    try {
      const res = await fetch("/api/super-admin/tenants");
      if (res.status === 401) {
        router.push("/super-admin/login");
        return;
      }
      const data = await res.json();
      setTenants(data.tenants || []);
      if (data.stats) setStats(data.stats);
    } catch {
      toast.error("Failed to load tenants");
    } finally {
      setLoading(false);
    }
  }, [router, toast]);

  useEffect(() => {
    loadTenants();
  }, [loadTenants]);

  async function handleLogout() {
    await fetch("/api/super-admin/auth/logout", { method: "POST" });
    router.push("/super-admin/login");
  }

  async function handleToggleStatus(t: TenantRow) {
    const next = t.subscription_status === "active" ? "inactive" : "active";
    try {
      const res = await fetch(`/api/super-admin/tenants/${t.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription_status: next }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update status");
        return;
      }
      toast.success(
        `${t.name} marked as ${next === "active" ? "Active" : "Inactive"}`
      );
      loadTenants();
    } catch {
      toast.error("Network error");
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/super-admin/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to create tenant");
        return;
      }
      toast.success(`Tenant "${createForm.name}" created at /${data.slug}`);
      setCreateOpen(false);
      setSlugTouched(false);
      setCreateForm({
        name: "",
        slug: "",
        plan_name: "standard",
        subscription_status: "active",
        owner_name: "",
        owner_email: "",
        owner_phone: "",
        notes: "",
        admin_username: "admin",
        admin_password: "",
        seed_sample_menu: true,
      });
      loadTenants();
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/super-admin/tenants/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editTarget.name,
          slug: editTarget.slug,
          plan_name: editTarget.plan_name,
          subscription_status: editTarget.subscription_status,
          owner_name: editTarget.owner_name,
          owner_email: editTarget.owner_email,
          owner_phone: editTarget.owner_phone,
          notes: editTarget.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update tenant");
        return;
      }
      toast.success("Tenant updated");
      setEditTarget(null);
      loadTenants();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pwTarget) return;
    setSavingPw(true);
    try {
      const res = await fetch(`/api/super-admin/tenants/${pwTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset_admin_password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to reset password");
        return;
      }
      toast.success(`Admin password updated for ${pwTarget.name}`);
      setPwTarget(null);
      setNewPassword("");
    } finally {
      setSavingPw(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/super-admin/tenants/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to delete tenant");
        return;
      }
      toast.success(`Deleted tenant "${deleteTarget.name}"`);
      setDeleteTarget(null);
      loadTenants();
    } finally {
      setDeleting(false);
    }
  }

  function copyTenantUrl(slug: string) {
    const url = `${window.location.origin}/${slug}`;
    navigator.clipboard.writeText(url);
    toast.info(`Copied ${url}`);
  }

  const filtered = tenants.filter((t) => {
    if (statusFilter !== "all" && t.subscription_status !== statusFilter) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.slug.toLowerCase().includes(q) ||
      t.owner_name.toLowerCase().includes(q) ||
      t.owner_email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-orange-600 text-white flex items-center justify-center font-bold">
              BK
            </div>
            <div>
              <div className="font-bold text-stone-900 leading-tight">
                BillKhana Super Admin
              </div>
              <div className="text-xs text-stone-500">
                BillKhana Restaurant POS Control Center
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-sm font-medium text-stone-600 hover:text-stone-900 px-3 py-1.5 rounded-lg hover:bg-stone-100"
            >
              Landing Page
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3.5 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between text-stone-500 text-xs font-medium">
              <span>Total Restaurants</span>
              <Building2 className="h-4 w-4 text-orange-600" />
            </div>
            <div className="text-2xl font-bold text-stone-900 mt-2">
              {stats.totalTenants}
            </div>
          </div>
          <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between text-stone-500 text-xs font-medium">
              <span>Active Subscriptions</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-2">
              {stats.activeTenants}
            </div>
          </div>
          <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between text-stone-500 text-xs font-medium">
              <span>Inactive / Suspended</span>
              <XCircle className="h-4 w-4 text-red-500" />
            </div>
            <div className="text-2xl font-bold text-red-600 mt-2">
              {stats.inactiveTenants}
            </div>
          </div>
          <div className="rounded-2xl bg-white p-5 border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between text-stone-500 text-xs font-medium">
              <span>Platform Orders</span>
              <ShoppingBag className="h-4 w-4 text-orange-600" />
            </div>
            <div className="text-2xl font-bold text-stone-900 mt-2">
              {stats.totalPlatformOrders}
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="h-4 w-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search restaurant, slug, or owner..."
                className="w-full rounded-xl border border-stone-300 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div className="inline-flex rounded-xl bg-white border border-stone-200 p-1">
              {(["all", "active", "inactive"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                    statusFilter === st
                      ? "bg-stone-900 text-white"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Create Tenant
          </button>
        </div>

        {/* Tenants List */}
        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl bg-white border border-stone-200 p-12 text-center">
            <Store className="h-10 w-10 text-stone-300 mx-auto mb-3" />
            <p className="text-stone-600 font-medium">No tenants found</p>
            <p className="text-xs text-stone-400 mt-1">
              Create your first restaurant tenant to get started.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Restaurant</th>
                    <th className="px-5 py-3.5 font-semibold">Tenant POS URL</th>
                    <th className="px-5 py-3.5 font-semibold">Plan</th>
                    <th className="px-5 py-3.5 font-semibold">Subscription</th>
                    <th className="px-5 py-3.5 font-semibold">Usage</th>
                    <th className="px-5 py-3.5 font-semibold text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filtered.map((t) => (
                    <tr key={t.id} className="hover:bg-stone-50/70">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {t.logo_path ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={t.logo_path}
                              alt={t.name}
                              className="h-10 w-10 rounded-xl object-cover border border-stone-200"
                            />
                          ) : (
                            <div className="h-10 w-10 rounded-xl bg-orange-100 text-orange-700 font-bold flex items-center justify-center">
                              {t.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-semibold text-stone-900">
                              {t.name}
                            </div>
                            <div className="text-xs text-stone-500">
                              {t.owner_name || "No owner"}
                              {t.owner_phone ? ` · ${t.owner_phone}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <code className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-mono text-stone-800">
                            /{t.slug}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyTenantUrl(t.slug)}
                            title="Copy POS Link"
                            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <Link
                            href={`/${t.slug}`}
                            target="_blank"
                            title="Open Tenant POS"
                            className="p-1.5 rounded-lg text-orange-600 hover:bg-orange-50"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span className="inline-flex rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700 capitalize">
                          {t.plan_name}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(t)}
                          title="Click to toggle subscription status"
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                            t.subscription_status === "active"
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-red-100 text-red-700 hover:bg-red-200"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              t.subscription_status === "active"
                                ? "bg-emerald-600"
                                : "bg-red-600"
                            }`}
                          />
                          {t.subscription_status === "active"
                            ? "Active"
                            : "Inactive"}
                        </button>
                      </td>

                      <td className="px-5 py-4">
                        <div className="text-xs text-stone-700 font-medium">
                          {t.order_count} orders ·{" "}
                          {formatMoney(t.total_revenue)}
                        </div>
                        <div className="text-xs text-stone-400">
                          {t.user_count} staff users
                        </div>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditTarget(t)}
                            title="Edit Tenant"
                            className="p-2 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPwTarget(t);
                              setNewPassword("");
                            }}
                            title="Reset Tenant Admin Password"
                            className="p-2 rounded-lg text-stone-500 hover:text-orange-600 hover:bg-orange-50"
                          >
                            <KeyRound className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(t)}
                            title="Delete Tenant"
                            className="p-2 rounded-lg text-stone-500 hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Create Tenant Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-stone-200 my-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-stone-900">
                Create Restaurant Tenant
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Restaurant Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setCreateForm((prev) => ({
                        ...prev,
                        name,
                        slug: slugTouched ? prev.slug : slugify(name),
                      }));
                    }}
                    placeholder="XYZ Restaurant"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    URL Slug * (/{createForm.slug || "slug"})
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setCreateForm({
                        ...createForm,
                        slug: slugify(e.target.value),
                      });
                    }}
                    placeholder="xyzrestaurant"
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Subscription Status
                  </label>
                  <select
                    value={createForm.subscription_status}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        subscription_status: e.target.value as
                          | "active"
                          | "inactive",
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Plan
                  </label>
                  <select
                    value={createForm.plan_name}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, plan_name: e.target.value })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  >
                    <option value="starter">Starter</option>
                    <option value="standard">Standard</option>
                    <option value="pro">Pro</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    value={createForm.owner_name}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        owner_name: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Owner Phone
                  </label>
                  <input
                    type="text"
                    value={createForm.owner_phone}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        owner_phone: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Owner Email
                  </label>
                  <input
                    type="email"
                    value={createForm.owner_email}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        owner_email: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-stone-50 p-3.5 border border-stone-200 space-y-3">
                <div className="text-xs font-semibold text-stone-700">
                  Initial Tenant Admin Account
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-stone-600 mb-1">
                      Admin Username *
                    </label>
                    <input
                      type="text"
                      required
                      value={createForm.admin_username}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          admin_username: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-600 mb-1">
                      Admin Password * (min 6 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={createForm.admin_password}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          admin_password: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createForm.seed_sample_menu}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      seed_sample_menu: e.target.checked,
                    })
                  }
                  className="rounded border-stone-300 text-orange-600"
                />
                Seed starter restaurant categories & menu items
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create Tenant"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Tenant Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-stone-200">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-stone-900">
                Edit Tenant: {editTarget.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Restaurant Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editTarget.name}
                    onChange={(e) =>
                      setEditTarget({ ...editTarget, name: e.target.value })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    URL Slug
                  </label>
                  <input
                    type="text"
                    required
                    value={editTarget.slug}
                    onChange={(e) =>
                      setEditTarget({
                        ...editTarget,
                        slug: slugify(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Subscription Status
                  </label>
                  <select
                    value={editTarget.subscription_status}
                    onChange={(e) =>
                      setEditTarget({
                        ...editTarget,
                        subscription_status: e.target.value as
                          | "active"
                          | "inactive",
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Plan
                  </label>
                  <select
                    value={editTarget.plan_name}
                    onChange={(e) =>
                      setEditTarget({
                        ...editTarget,
                        plan_name: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  >
                    <option value="starter">Starter</option>
                    <option value="standard">Standard</option>
                    <option value="pro">Pro</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    value={editTarget.owner_name}
                    onChange={(e) =>
                      setEditTarget({
                        ...editTarget,
                        owner_name: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Owner Phone
                  </label>
                  <input
                    type="text"
                    value={editTarget.owner_phone}
                    onChange={(e) =>
                      setEditTarget({
                        ...editTarget,
                        owner_phone: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Owner Email
                  </label>
                  <input
                    type="email"
                    value={editTarget.owner_email}
                    onChange={(e) =>
                      setEditTarget({
                        ...editTarget,
                        owner_email: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Admin Password Modal */}
      {pwTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-stone-200">
            <h2 className="text-base font-bold text-stone-900 mb-1">
              Reset Admin Password
            </h2>
            <p className="text-xs text-stone-500 mb-4">
              Set a new password for {pwTarget.name}&apos;s primary admin user.
            </p>
            <form onSubmit={handleResetPassword} className="space-y-4">
              <input
                type="password"
                required
                minLength={6}
                autoFocus
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 chars)"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPwTarget(null)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPw}
                  className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {savingPw ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Restaurant Tenant?"
        description={`This will permanently delete "${deleteTarget?.name}" and all its orders, products, customers, and users. This action cannot be undone.`}
        confirmLabel="Delete Tenant"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
