"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Save, Loader2, Upload, Trash2, Store } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import type { AppSettings } from "@/lib/settings";
import {
  compressImageFile,
  fetchWithTimeout,
  fileToDataUrl,
} from "@/lib/offline-sync";

export default function TenantAdminSettingsPage() {
  const { tenant: slug } = useParams<{ tenant: string }>();
  const toast = useToast();
  const [form, setForm] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    fetch(`/api/t/${slug}/settings`)
      .then((r) => r.json())
      .then((data) => setForm(data.settings))
      .finally(() => setLoading(false));
  }, [slug]);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !form) return;
    setUploadingLogo(true);
    try {
      const file = await compressImageFile(rawFile, 512, 0.86);
      const dataUrl = await fileToDataUrl(file);
      const res = await fetchWithTimeout(
        `/api/t/${slug}/uploads`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dataUrl }),
        },
        30000
      );
      const text = await res.text();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let data: any = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }
      if (!res.ok) {
        toast.error(data.error || `Failed to upload logo (HTTP ${res.status})`);
        return;
      }
      setForm({ ...form, restaurant_logo: data.path });
      toast.success("Logo uploaded — click Save Settings to apply");
    } catch {
      toast.error("Network error while uploading logo");
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/t/${slug}/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to save settings");
        return;
      }
      toast.success("Branding & settings saved");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !form) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">
          Branding & Settings
        </h1>
        <p className="text-sm text-stone-500">
          Customize your restaurant logo, receipt layout, currency, and tax
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white p-6 border border-stone-200 shadow-sm space-y-5"
      >
        {/* Logo Uploader */}
        <div className="flex items-center gap-4 pb-4 border-b border-stone-100">
          {form.restaurant_logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={form.restaurant_logo}
              alt="Restaurant Logo"
              className="h-16 w-16 rounded-2xl object-cover border border-stone-200"
            />
          ) : (
            <div className="h-16 w-16 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <Store className="h-7 w-7" />
            </div>
          )}
          <div className="space-y-1.5">
            <div className="text-sm font-semibold text-stone-900">
              Restaurant Logo
            </div>
            <div className="flex items-center gap-2">
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50">
                {uploadingLogo ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                Upload Logo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
              </label>
              {form.restaurant_logo && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, restaurant_logo: "" })}
                  className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
            <p className="text-[11px] text-stone-400">
              Shown on login screen, POS header, and printed thermal receipts
            </p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">
            Restaurant Name
          </label>
          <input
            type="text"
            required
            value={form.restaurant_name}
            onChange={(e) =>
              setForm({ ...form, restaurant_name: e.target.value })
            }
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">
            Address
          </label>
          <input
            type="text"
            value={form.restaurant_address}
            onChange={(e) =>
              setForm({ ...form, restaurant_address: e.target.value })
            }
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Phone
            </label>
            <input
              type="text"
              value={form.restaurant_phone}
              onChange={(e) =>
                setForm({ ...form, restaurant_phone: e.target.value })
              }
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Currency Symbol
            </label>
            <input
              type="text"
              value={form.currency_symbol}
              onChange={(e) =>
                setForm({ ...form, currency_symbol: e.target.value })
              }
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Paper Width
            </label>
            <select
              value={form.receipt_paper_width}
              onChange={(e) =>
                setForm({
                  ...form,
                  receipt_paper_width: e.target.value as AppSettings["receipt_paper_width"],
                })
              }
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            >
              <option value="80">80mm Thermal</option>
              <option value="76">76mm Thermal</option>
              <option value="58">58mm Thermal</option>
              <option value="A5">A5 Sheet</option>
              <option value="A4">A4 Sheet</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Print Mode
            </label>
            <select
              value={form.receipt_print_mode}
              onChange={(e) =>
                setForm({
                  ...form,
                  receipt_print_mode: e.target.value as AppSettings["receipt_print_mode"],
                })
              }
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            >
              <option value="single">Single Receipt</option>
              <option value="per_item">Per-Item Kitchen Slips</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">
              Tax (%)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={form.tax_percent}
              onChange={(e) =>
                setForm({ ...form, tax_percent: e.target.value })
              }
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-stone-700 mb-1">
            Receipt Footer Message
          </label>
          <input
            type="text"
            value={form.receipt_footer}
            onChange={(e) =>
              setForm({ ...form, receipt_footer: e.target.value })
            }
            className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.auto_print === "true"}
            onChange={(e) =>
              setForm({
                ...form,
                auto_print: e.target.checked ? "true" : "false",
              })
            }
            className="rounded border-stone-300 text-orange-600"
          />
          Automatically open print dialog after checkout
        </label>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
