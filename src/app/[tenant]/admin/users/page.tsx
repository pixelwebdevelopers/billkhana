"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { Plus, Loader2, X } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

interface StaffUser {
  id: number;
  username: string;
  full_name: string;
  role: "admin" | "cashier";
  is_active: number;
}

export default function TenantAdminUsersPage() {
  const { tenant: slug } = useParams<{ tenant: string }>();
  const toast = useToast();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    username: "",
    full_name: "",
    password: "",
    role: "cashier" as "admin" | "cashier",
  });
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      const res = await fetch(`/api/t/${slug}/users`);
      const data = await res.json();
      setUsers(data.users || []);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/t/${slug}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to create user");
        return;
      }
      toast.success("Staff user created");
      setModalOpen(false);
      setForm({ username: "", full_name: "", password: "", role: "cashier" });
      loadUsers();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u: StaffUser) {
    await fetch(`/api/t/${slug}/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !u.is_active }),
    });
    toast.success(`${u.full_name} ${u.is_active ? "disabled" : "enabled"}`);
    loadUsers();
  }

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Staff Users</h1>
          <p className="text-sm text-stone-500">
            Manage cashiers and restaurant admins
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Add Staff
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
          <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Username</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-stone-50">
                <td className="px-4 py-3 font-semibold text-stone-900">
                  {u.full_name}
                </td>
                <td className="px-4 py-3 font-mono text-xs">{u.username}</td>
                <td className="px-4 py-3 capitalize text-xs font-medium">
                  {u.role}
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleActive(u)}
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                      u.is_active
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-stone-200 text-stone-600"
                    }`}
                  >
                    {u.is_active ? "Active" : "Disabled"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-stone-900">
                Add Staff User
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={form.full_name}
                onChange={(e) =>
                  setForm({ ...form, full_name: e.target.value })
                }
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Username *"
                value={form.username}
                onChange={(e) =>
                  setForm({ ...form, username: e.target.value })
                }
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6 chars) *"
                value={form.password}
                onChange={(e) =>
                  setForm({ ...form, password: e.target.value })
                }
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <select
                value={form.role}
                onChange={(e) =>
                  setForm({
                    ...form,
                    role: e.target.value as "admin" | "cashier",
                  })
                }
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              >
                <option value="cashier">Cashier</option>
                <option value="admin">Admin</option>
              </select>
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-orange-600 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Staff"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
