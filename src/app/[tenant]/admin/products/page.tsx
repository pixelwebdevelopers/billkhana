"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { Plus, Trash2, Edit3, Upload, Loader2, X } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { formatMoney } from "@/lib/money";
import { getOfflineDb, enqueueSyncMutation } from "@/lib/offline-db";
import {
  fetchWithTimeout,
  fileToDataUrl,
  compressImageFile,
} from "@/lib/offline-sync";

interface Category {
  id: number;
  name: string;
  sort_order: number;
  is_active: number;
}

interface Product {
  id: number;
  category_id: number | null;
  category_name: string | null;
  name: string;
  price: number;
  image_path: string | null;
  is_active: number;
  sort_order: number;
}

export default function TenantAdminProductsPage() {
  const { tenant: slug } = useParams<{ tenant: string }>();
  const toast = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [newCatName, setNewCatName] = useState("");
  const [addingCat, setAddingCat] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState({
    name: "",
    price: "",
    category_id: "" as number | "",
    image_path: "",
    local_image_data_url: "" as string,
    is_active: true,
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      if (!navigator.onLine) throw new Error("offline");
      const [cRes, pRes] = await Promise.all([
        fetchWithTimeout(`/api/t/${slug}/categories`, undefined, 6000),
        fetchWithTimeout(`/api/t/${slug}/products`, undefined, 6000),
      ]);
      if (!cRes.ok || !pRes.ok) throw new Error("fetch failed");
      const cData = await cRes.json();
      const pData = await pRes.json();
      const cats: Category[] = cData.categories || [];
      const prods: Product[] = pData.products || [];
      setCategories(cats);
      setProducts(prods);

      const db = getOfflineDb();
      await db.transaction("rw", [db.categories, db.products], async () => {
        await db.categories.where("tenant_slug").equals(slug).delete();
        await db.products.where("tenant_slug").equals(slug).delete();
        if (cats.length) {
          await db.categories.bulkPut(
            cats.map((c) => ({ ...c, tenant_slug: slug }))
          );
        }
        if (prods.length) {
          await db.products.bulkPut(
            prods.map((p) => ({ ...p, tenant_slug: slug }))
          );
        }
      });
    } catch {
      const db = getOfflineDb();
      const [localCats, localProds] = await Promise.all([
        db.categories.where("tenant_slug").equals(slug).sortBy("sort_order"),
        db.products.where("tenant_slug").equals(slug).sortBy("sort_order"),
      ]);
      setCategories(
        localCats.map((c) => ({
          id: c.id,
          name: c.name,
          sort_order: c.sort_order,
          is_active: c.is_active ?? 1,
        }))
      );
      setProducts(
        localProds.map((p) => ({
          id: p.id,
          category_id: p.category_id,
          category_name:
            localCats.find((c) => c.id === p.category_id)?.name || null,
          name: p.name,
          price: p.price,
          image_path: p.image_path,
          is_active: p.is_active ?? 1,
          sort_order: p.sort_order ?? 0,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setAddingCat(true);
    const payload = {
      name: newCatName.trim(),
      sort_order: categories.length + 1,
    };
    try {
      if (!navigator.onLine) throw new Error("offline");
      const res = await fetchWithTimeout(
        `/api/t/${slug}/categories`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        6000
      );
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || "Failed to add category");
        return;
      }
      setNewCatName("");
      toast.success("Category added");
      loadData();
    } catch {
      const tempId = -Date.now();
      const db = getOfflineDb();
      await db.categories.put({
        id: tempId,
        tenant_slug: slug,
        name: payload.name,
        sort_order: payload.sort_order,
        is_active: 1,
      });
      await enqueueSyncMutation({
        tenant_slug: slug,
        entity: "category",
        action: "create",
        local_id: tempId,
        payload,
      });
      setCategories((prev) => [
        ...prev,
        { id: tempId, name: payload.name, sort_order: payload.sort_order, is_active: 1 },
      ]);
      setNewCatName("");
      toast.info("Category saved offline — will sync when online");
    } finally {
      setAddingCat(false);
    }
  }

  async function handleDeleteCategory(id: number) {
    try {
      if (!navigator.onLine || id < 0) throw new Error("offline");
      await fetchWithTimeout(
        `/api/t/${slug}/categories/${id}`,
        { method: "DELETE" },
        6000
      );
      toast.success("Category deleted");
      loadData();
    } catch {
      const db = getOfflineDb();
      await db.categories.delete([slug, id]);
      if (id > 0) {
        await enqueueSyncMutation({
          tenant_slug: slug,
          entity: "category",
          action: "delete",
          local_id: id,
          payload: {},
        });
      }
      setCategories((prev) => prev.filter((c) => c.id !== id));
      toast.info("Category removed locally");
    }
  }

  function openCreateProduct() {
    setEditing(null);
    setForm({
      name: "",
      price: "",
      category_id: categories[0]?.id ?? "",
      image_path: "",
      local_image_data_url: "",
      is_active: true,
    });
    setModalOpen(true);
  }

  function openEditProduct(p: Product) {
    setEditing(p);
    setForm({
      name: p.name,
      price: String(p.price),
      category_id: p.category_id ?? "",
      image_path: p.image_path || "",
      local_image_data_url: "",
      is_active: Boolean(p.is_active),
    });
    setModalOpen(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setUploading(true);
    try {
      const file = await compressImageFile(rawFile, 800, 0.84);
      const dataUrl = await fileToDataUrl(file);
      if (!navigator.onLine) {
        setForm((prev) => ({
          ...prev,
          image_path: dataUrl,
          local_image_data_url: dataUrl,
        }));
        toast.info(
          "Image saved locally — will upload to cloud storage when online"
        );
        return;
      }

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
        toast.error(data.error || `Upload failed (HTTP ${res.status})`);
        return;
      }

      setForm((prev) => ({
        ...prev,
        image_path: data.path,
        local_image_data_url: "",
      }));
      toast.success("Image uploaded");
    } catch {
      const compressed = await compressImageFile(rawFile, 800, 0.84);
      const dataUrl = await fileToDataUrl(compressed);
      setForm((prev) => ({
        ...prev,
        image_path: dataUrl,
        local_image_data_url: dataUrl,
      }));
      toast.info(
        "Image saved locally — will upload to cloud storage when online"
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    let resolvedImagePath: string | null = form.local_image_data_url
      ? null
      : form.image_path || null;

    try {
      if (!navigator.onLine || (editing && editing.id < 0)) {
        throw new Error("offline");
      }

      // If an image was staged locally, upload it to cloud storage before saving
      if (form.local_image_data_url) {
        const upRes = await fetchWithTimeout(
          `/api/t/${slug}/uploads`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ dataUrl: form.local_image_data_url }),
          },
          30000
        );
        const upText = await upRes.text();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let upData: any = {};
        try {
          upData = upText ? JSON.parse(upText) : {};
        } catch {
          upData = {};
        }
        if (!upRes.ok) {
          toast.error(
            upData.error || `Image upload failed (HTTP ${upRes.status})`
          );
          return;
        }
        resolvedImagePath = upData.path;
      }

      const payload = {
        name: form.name.trim(),
        price: Number(form.price),
        category_id: form.category_id ? Number(form.category_id) : null,
        image_path: resolvedImagePath,
        is_active: form.is_active,
      };

      const url = editing
        ? `/api/t/${slug}/products/${editing.id}`
        : `/api/t/${slug}/products`;
      const res = await fetchWithTimeout(
        url,
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        10000
      );
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || "Failed to save product");
        return;
      }
      toast.success(editing ? "Product updated" : "Product created");
      setModalOpen(false);
      loadData();
    } catch {
      const payload = {
        name: form.name.trim(),
        price: Number(form.price),
        category_id: form.category_id ? Number(form.category_id) : null,
        image_path: resolvedImagePath,
        is_active: form.is_active,
      };
      const db = getOfflineDb();
      const targetId = editing ? editing.id : -Date.now();
      const catName =
        categories.find((c) => c.id === payload.category_id)?.name || null;

      await db.products.put({
        id: targetId,
        tenant_slug: slug,
        category_id: payload.category_id,
        category_name: catName,
        name: payload.name,
        price: payload.price,
        image_path: form.local_image_data_url || form.image_path || null,
        is_active: payload.is_active ? 1 : 0,
        sort_order: editing?.sort_order ?? products.length + 1,
      });

      await enqueueSyncMutation({
        tenant_slug: slug,
        entity: "product",
        action: editing ? "update" : "create",
        local_id: targetId,
        payload,
        local_image_data_url: form.local_image_data_url || null,
      });

      setModalOpen(false);
      await loadData();
      toast.info("Product saved locally — will sync when online");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(id: number) {
    try {
      if (!navigator.onLine || id < 0) throw new Error("offline");
      await fetchWithTimeout(
        `/api/t/${slug}/products/${id}`,
        { method: "DELETE" },
        6000
      );
      toast.success("Product deleted");
      loadData();
    } catch {
      const db = getOfflineDb();
      await db.products.delete([slug, id]);
      if (id > 0) {
        await enqueueSyncMutation({
          tenant_slug: slug,
          entity: "product",
          action: "delete",
          local_id: id,
          payload: {},
        });
      }
      setProducts((prev) => prev.filter((p) => p.id !== id));
      toast.info("Product removed locally");
    }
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Menu &amp; Products</h1>
          <p className="text-sm text-stone-500">
            Manage categories, items, prices, and photos (works offline too)
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateProduct}
          className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {/* Categories Bar */}
      <div className="rounded-2xl bg-white p-4 border border-stone-200 shadow-sm space-y-3">
        <div className="text-xs font-bold uppercase text-stone-500">
          Categories
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <div
              key={c.id}
              className="inline-flex items-center gap-2 rounded-xl bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-800"
            >
              <span>{c.name}</span>
              <button
                type="button"
                onClick={() => handleDeleteCategory(c.id)}
                className="text-stone-400 hover:text-red-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
        <form onSubmit={handleAddCategory} className="flex gap-2 max-w-sm">
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category name..."
            className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={addingCat}
            className="rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800"
          >
            Add
          </button>
        </form>
      </div>

      {/* Products Table */}
      <div className="rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 border-b border-stone-200 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          p.image_path ||
                          `/api/placeholder?name=${encodeURIComponent(p.name)}`
                        }
                        alt={p.name}
                        className="h-10 w-10 rounded-xl object-cover border border-stone-200"
                      />
                      <span className="font-semibold text-stone-900">
                        {p.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-600">
                    {p.category_name || "Uncategorized"}
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {formatMoney(p.price)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        p.is_active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-stone-200 text-stone-600"
                      }`}
                    >
                      {p.is_active ? "Active" : "Hidden"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEditProduct(p)}
                      className="p-2 text-stone-500 hover:text-stone-900"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(p.id)}
                      className="p-2 text-stone-500 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-stone-900">
                {editing ? "Edit Product" : "Add Product"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Price *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) =>
                      setForm({ ...form, price: e.target.value })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Category
                  </label>
                  <select
                    value={form.category_id}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        category_id: e.target.value
                          ? Number(e.target.value)
                          : "",
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {form.image_path && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.image_path}
                    alt="Preview"
                    className="h-12 w-12 rounded-xl object-cover border"
                  />
                )}
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">
                  {uploading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  Upload Item Image
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-sm text-stone-700">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm({ ...form, is_active: e.target.checked })
                  }
                  className="rounded border-stone-300 text-orange-600"
                />
                Active on POS menu
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
