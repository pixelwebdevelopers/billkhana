"use client";

import React, {
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Search,
  X,
  Plus,
  Minus,
  Trash2,
  Banknote,
  CreditCard,
  LogOut,
  ClipboardList,
  ShieldCheck,
  KeyRound,
  UserPlus,
  Loader2,
  ShoppingBag,
  Wifi,
  WifiOff,
  RefreshCw,
  Store,
  Wallet,
  Users,
  Printer,
  Check,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { InstallPwaButton } from "@/components/InstallPwaButton";
import { ReceiptView, type ReceiptItem, type ReceiptOrder } from "@/components/ReceiptView";
import { formatMoney, toCents, fromCents } from "@/lib/money";
import type { AppSettings } from "@/lib/settings";
import {
  getOfflineDb,
  savePosCache,
  getPosCache,
  queueOfflineOrder,
  getPendingSyncCount,
  enqueueSyncMutation,
  type OfflineOrderPayload,
} from "@/lib/offline-db";
import {
  fetchWithTimeout,
  prewarmRoutesForOffline,
  safeJson,
  syncAllPending,
} from "@/lib/offline-sync";

interface Category {
  id: number;
  name: string;
  sort_order: number;
}

interface Product {
  id: number;
  category_id: number | null;
  name: string;
  price: number;
  image_path: string | null;
}

interface Customer {
  id: number;
  name: string;
  phone: string;
  balance?: number;
}

interface CartItem {
  product: Product;
  quantity: number;
}

interface PosUser {
  userId: number;
  username: string;
  fullName: string;
  role: "admin" | "cashier";
}

interface PosTenant {
  id: number;
  slug: string;
  name: string;
  logo_path: string | null;
}

function generateUuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `off-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function TenantPosPage() {
  const params = useParams<{ tenant: string }>();
  const slug = params.tenant;
  const router = useRouter();
  const toast = useToast();
  const searchRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<PosUser | null>(null);
  const [tenant, setTenant] = useState<PosTenant | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);

  // Offline & Sync state
  const [isOnline, setIsOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const syncInFlightRef = useRef(false);

  // POS UI state
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | "all">(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<"dine_in" | "takeaway">("dine_in");
  const [tableNo, setTableNo] = useState("");
  const [discountInput, setDiscountInput] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [mobileView, setMobileView] = useState<"menu" | "cart">("menu");

  // Payment Modals
  const [paymentModal, setPaymentModal] = useState<"cash" | "credit" | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [cashReceivedInput, setCashReceivedInput] = useState("");

  // Credit Modal state
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(
    null
  );
  const [creditPaidNowInput, setCreditPaidNowInput] = useState("0");
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  // POS Quick Expenses Modal
  const [expensesModalOpen, setExpensesModalOpen] = useState(false);
  const [todayExpenses, setTodayExpenses] = useState<
    Array<{ id: number; title: string; category: string; amount: number }>
  >([]);
  const [todayExpenseTotal, setTodayExpenseTotal] = useState(0);
  const [expTitle, setExpTitle] = useState("");
  const [expCategory, setExpCategory] = useState("Kitchen Supplies");
  const [expAmount, setExpAmount] = useState("");
  const [expNote, setExpNote] = useState("");
  const [savingExp, setSavingExp] = useState(false);

  // POS Credit Customers Modal
  const [creditListModalOpen, setCreditListModalOpen] = useState(false);
  const [creditListSearch, setCreditListSearch] = useState("");

  // In-page Offline Receipt Print Modal (zero network/RSC required)
  const [offlineReceiptModal, setOfflineReceiptModal] = useState<{
    order: ReceiptOrder;
    items: ReceiptItem[];
  } | null>(null);

  const refreshPendingCount = useCallback(async () => {
    const count = await getPendingSyncCount(slug);
    setPendingCount(count);
  }, [slug]);

  const syncOfflineOrders = useCallback(
    async (silent = false) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (syncInFlightRef.current) return;

      const count = await getPendingSyncCount(slug);
      if (count === 0) {
        setPendingCount(0);
        return;
      }

      syncInFlightRef.current = true;
      setSyncing(true);
      try {
        const { syncedCount, failedCount } = await syncAllPending(slug, !silent);
        await refreshPendingCount();
        if (syncedCount > 0) {
          toast.success(
            `Synced ${syncedCount} offline ${
              syncedCount === 1 ? "item" : "items"
            } to server`
          );
        } else if (failedCount > 0 && !silent) {
          toast.error("Some items could not sync yet — will retry automatically");
        }
      } catch {
        if (!silent) toast.error("Sync failed — will retry automatically");
      } finally {
        syncInFlightRef.current = false;
        setSyncing(false);
      }
    },
    [slug, refreshPendingCount, toast]
  );

  // Load POS data (network first, Dexie IndexedDB fallback)
  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        if (!navigator.onLine) {
          throw new Error("offline");
        }
        const res = await fetchWithTimeout(
          `/api/t/${slug}/pos/init`,
          undefined,
          7000
        );
        if (res.status === 401) {
          let hasLocalSession = false;
          try {
            hasLocalSession = Boolean(
              localStorage.getItem(`bk_offline_auth_${slug}`) ||
                localStorage.getItem(`bk_active_session_${slug}`)
            );
          } catch {
            // ignore
          }
          if (hasLocalSession && !navigator.onLine) {
            throw new Error("offline");
          }
          try {
            localStorage.removeItem(`bk_active_session_${slug}`);
            localStorage.removeItem(`bk_offline_auth_${slug}`);
          } catch {
            // ignore
          }
          window.location.assign(`/${slug}/login`);
          return;
        }
        if (res.ok) {
          const data = await safeJson<{
            user: PosUser;
            tenant: PosTenant;
            settings: AppSettings;
            categories?: Category[];
            products?: Product[];
            customers?: Customer[];
          }>(res);
          if (!data || !data.user) throw new Error("Invalid init response");
          if (!mounted) return;
          setUser(data.user);
          setTenant(data.tenant);
          setSettings(data.settings);
          setCategories(data.categories || []);
          setProducts(data.products || []);
          setCustomers(data.customers || []);
          try {
            localStorage.setItem(
              `bk_active_session_${slug}`,
              JSON.stringify({
                userId: data.user.userId,
                username: data.user.username,
                fullName: data.user.fullName,
                role: data.user.role,
                ts: Date.now(),
              })
            );
          } catch {
            // ignore
          }
          await savePosCache(slug, {
            ...data,
            categories: data.categories || [],
            products: data.products || [],
            customers: data.customers || [],
          });
          prewarmRoutesForOffline(slug).catch(() => {});
        } else {
          throw new Error("Init failed");
        }
      } catch {
        const cached = await getPosCache(slug);
        if (cached && mounted) {
          let activeUser = cached.user;
          try {
            const rawAuth =
              localStorage.getItem(`bk_offline_auth_${slug}`) ||
              localStorage.getItem(`bk_active_session_${slug}`);
            if (rawAuth) {
              const parsed = JSON.parse(rawAuth) as PosUser;
              if (parsed?.userId) activeUser = parsed;
            }
          } catch {
            // ignore storage parse error
          }
          setUser(activeUser);
          setTenant(cached.tenant);
          setSettings(cached.settings);
          setCategories(cached.categories || []);
          setProducts(cached.products || []);
          setCustomers(cached.customers || []);
          toast.info("Loaded cached POS menu (Offline Mode)");
        } else if (mounted) {
          toast.error("Unable to load POS data");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();
    refreshPendingCount();
    return () => {
      mounted = false;
    };
  }, [slug, refreshPendingCount, toast]);

  // Keyboard shortcut: '/' focuses search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Online/Offline listeners & periodic sync
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      toast.info("Back online — syncing queued orders...");
      syncOfflineOrders(true);
    };
    const onOffline = () => {
      setIsOnline(false);
      toast.info("Offline mode active — orders will save locally");
    };

    setIsOnline(navigator.onLine);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if (navigator.onLine) {
      syncOfflineOrders(true);
    }

    const timer = setInterval(() => {
      if (navigator.onLine) {
        syncOfflineOrders(true);
      }
    }, 15000);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      clearInterval(timer);
    };
  }, [syncOfflineOrders, toast]);

  const sym = settings?.currency_symbol || "Rs.";
  const taxPercent = Math.max(0, Number(settings?.tax_percent || 0));

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        selectedCategoryId === "all" || p.category_id === selectedCategoryId;
      const matchesSearch = !q || p.name.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategoryId, searchQuery]);

  const cartMap = useMemo(() => {
    const m = new Map<number, number>();
    for (const item of cart) m.set(item.product.id, item.quantity);
    return m;
  }, [cart]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const subtotalCents = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + toCents(item.product.price) * item.quantity,
        0
      ),
    [cart]
  );

  const discountCents = useMemo(() => {
    const raw = toCents(discountInput || 0);
    return Math.max(0, Math.min(raw, subtotalCents));
  }, [discountInput, subtotalCents]);

  const taxCents = useMemo(() => {
    const taxable = subtotalCents - discountCents;
    return Math.round((taxable * taxPercent) / 100);
  }, [subtotalCents, discountCents, taxPercent]);

  const totalCents = subtotalCents - discountCents + taxCents;
  const totalAmount = fromCents(totalCents);

  const cashReceivedCents = toCents(cashReceivedInput || 0);
  const changeDueCents = Math.max(0, cashReceivedCents - totalCents);

  function addToCart(product: Product) {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function updateQty(productId: number, delta: number) {
    setCart((prev) =>
      prev
        .map((i) =>
          i.product.id === productId
            ? { ...i, quantity: i.quantity + delta }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  }

  function removeItem(productId: number) {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  }

  function clearCart() {
    setCart([]);
    setDiscountInput("");
    setTableNo("");
    setNotes("");
    setConfirmClearOpen(false);
  }

  function openCashModal() {
    if (cart.length === 0) return;
    setCashReceivedInput(String(totalAmount));
    setPaymentModal("cash");
  }

  function openCreditModal() {
    if (cart.length === 0) return;
    setSelectedCustomerId(null);
    setCustomerSearch("");
    setCreditPaidNowInput(String(totalAmount));
    setShowNewCustomer(false);
    setPaymentModal("credit");
  }

  async function saveOrderOffline(
    clientOrderId: string,
    pType: "cash" | "credit",
    paidAmount: number,
    shouldPrint: boolean
  ) {
    const selectedCust = customers.find((c) => c.id === selectedCustomerId);
    const offlineOrderNum = `OFF-${Date.now().toString().slice(-6)}`;
    const nowIso = new Date().toISOString();
    const payload: OfflineOrderPayload = {
      client_order_id: clientOrderId,
      tenant_slug: slug,
      offline_order_number: offlineOrderNum,
      order_type: orderType,
      table_no: orderType === "dine_in" ? tableNo.trim() || null : null,
      customer_id: pType === "credit" ? selectedCustomerId : null,
      customer_name:
        pType === "credit" ? selectedCust?.name || null : null,
      discount: fromCents(discountCents),
      payment_type: pType,
      amount_paid: paidAmount,
      notes: notes.trim() || null,
      offline_created_at: nowIso,
      items: cart.map((c) => ({
        product_id: c.product.id,
        product_name: c.product.name,
        unit_price: Number(c.product.price),
        quantity: c.quantity,
        line_total: fromCents(toCents(c.product.price) * c.quantity),
      })),
      subtotal: fromCents(subtotalCents),
      tax_amount: fromCents(taxCents),
      total: totalAmount,
      cashier_name: user?.fullName || "Cashier",
    };

    await queueOfflineOrder(payload);
    if (pType === "credit" && selectedCustomerId) {
      const creditDelta = Math.max(0, totalAmount - paidAmount);
      if (creditDelta > 0) {
        setCustomers((prev) =>
          prev.map((c) =>
            c.id === selectedCustomerId
              ? { ...c, balance: Number(c.balance || 0) + creditDelta }
              : c
          )
        );
      }
    }
    await refreshPendingCount();
    setPaymentModal(null);
    clearCart();
    toast.info(`Saved offline (${offlineOrderNum}) — will auto-sync`);

    if (shouldPrint) {
      setOfflineReceiptModal({
        order: {
          id: clientOrderId,
          order_number: offlineOrderNum,
          cashier_name: payload.cashier_name,
          customer_name: payload.customer_name,
          order_type: payload.order_type,
          table_no: payload.table_no,
          subtotal: payload.subtotal,
          discount: payload.discount,
          tax_amount: payload.tax_amount,
          total: payload.total,
          payment_type: payload.payment_type,
          amount_paid: payload.amount_paid,
          status: "completed",
          notes: payload.notes,
          created_at: nowIso,
          is_offline: true,
        },
        items: payload.items.map((it, idx) => ({
          id: idx + 1,
          product_name: it.product_name,
          unit_price: it.unit_price,
          quantity: it.quantity,
          line_total: it.line_total,
        })),
      });
      setTimeout(() => window.print(), 250);
    }
  }

  async function submitOrder(pType: "cash" | "credit", shouldPrint: boolean) {
    if (cart.length === 0) return;
    if (pType === "credit" && !selectedCustomerId) {
      toast.error("Please select a customer for credit order");
      return;
    }

    const rawCreditPaid = Number(creditPaidNowInput || 0);
    const safeCreditPaid = Number.isFinite(rawCreditPaid) ? rawCreditPaid : 0;
    const paidAmount =
      pType === "cash"
        ? Math.max(totalAmount, fromCents(cashReceivedCents))
        : Math.max(0, Math.min(totalAmount, safeCreditPaid));

    if (pType === "cash" && cashReceivedCents < totalCents) {
      toast.error("Cash received is less than total payable");
      return;
    }

    setSubmitting(true);
    const clientOrderId = generateUuid();

    try {
      if (!navigator.onLine) {
        await saveOrderOffline(clientOrderId, pType, paidAmount, shouldPrint);
        return;
      }

      const res = await fetchWithTimeout(
        `/api/t/${slug}/orders`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client_order_id: clientOrderId,
            order_type: orderType,
            table_no: orderType === "dine_in" ? tableNo.trim() || null : null,
            customer_id: pType === "credit" ? selectedCustomerId : null,
            discount: fromCents(discountCents),
            payment_type: pType,
            amount_paid: paidAmount,
            notes: notes.trim() || null,
            items: cart.map((c) => ({
              product_id: c.product.id,
              quantity: c.quantity,
            })),
          }),
        },
        8000
      );

      if (res.status >= 500) {
        throw new Error("Server unreachable");
      }
      const data = await safeJson<{
        error?: string;
        orderNumber?: string;
        orderId?: number;
      }>(res);
      if (!res.ok || !data) {
        toast.error(data?.error || "Failed to place order");
        return;
      }

      setPaymentModal(null);
      clearCart();
      toast.success(`Order ${data.orderNumber} completed`);
      if (shouldPrint) {
        router.push(`/${slug}/receipt/${data.orderId}`);
      }
    } catch {
      await saveOrderOffline(clientOrderId, pType, paidAmount, shouldPrint);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!newCustName.trim()) return;
    setCreatingCustomer(true);
    const custPayload = {
      name: newCustName.trim(),
      phone: newCustPhone.trim(),
    };
    try {
      if (!navigator.onLine) throw new Error("offline");
      const res = await fetchWithTimeout(
        `/api/t/${slug}/customers`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(custPayload),
        },
        7000
      );
      if (res.status >= 500) {
        throw new Error("Server unreachable");
      }
      const data = await safeJson<{ id?: number; error?: string }>(res);
      if (!res.ok || !data?.id) {
        toast.error(data?.error || "Failed to add customer");
        return;
      }
      const created: Customer = {
        id: data.id,
        name: custPayload.name,
        phone: custPayload.phone,
        balance: 0,
      };
      setCustomers((prev) => [...prev, created]);
      setSelectedCustomerId(created.id);
      setShowNewCustomer(false);
      setNewCustName("");
      setNewCustPhone("");
      toast.success("Customer added");
    } catch {
      const tempId = -Date.now();
      const db = getOfflineDb();
      await db.customers.put({
        id: tempId,
        tenant_slug: slug,
        name: custPayload.name,
        phone: custPayload.phone,
        balance: 0,
      });
      await enqueueSyncMutation({
        tenant_slug: slug,
        entity: "customer",
        action: "create",
        local_id: tempId,
        payload: custPayload,
      });
      await refreshPendingCount();
      const created: Customer = {
        id: tempId,
        name: custPayload.name,
        phone: custPayload.phone,
        balance: 0,
      };
      setCustomers((prev) => [...prev, created]);
      setSelectedCustomerId(tempId);
      setShowNewCustomer(false);
      setNewCustName("");
      setNewCustPhone("");
      toast.info("Customer saved offline — will sync when online");
    } finally {
      setCreatingCustomer(false);
    }
  }

  async function openExpensesModal() {
    setExpensesModalOpen(true);
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Karachi",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    try {
      if (!navigator.onLine) throw new Error("offline");
      const res = await fetchWithTimeout(
        `/api/t/${slug}/expenses?type=daily`,
        undefined,
        6000
      );
      if (res.ok) {
        const data = await safeJson<{
          expenses?: Array<{ id: number; title: string; category: string; amount: number }>;
          summary?: { todayTotal?: number };
        }>(res);
        if (data) {
          setTodayExpenses(data.expenses || []);
          setTodayExpenseTotal(Number(data.summary?.todayTotal || 0));
          return;
        }
      }
      throw new Error("offline");
    } catch {
      const db = getOfflineDb();
      const local = await db.expenses
        .where("tenant_slug")
        .equals(slug)
        .filter((ex) => ex.expense_date === todayStr)
        .toArray();
      setTodayExpenses(local);
      setTodayExpenseTotal(
        local.reduce((s, x) => s + Number(x.amount || 0), 0)
      );
    }
  }

  async function handleQuickExpense(e: React.FormEvent) {
    e.preventDefault();
    const numAmt = Number(expAmount);
    if (!expTitle.trim() || !numAmt || numAmt <= 0) {
      toast.error("Enter a valid expense title and amount");
      return;
    }
    setSavingExp(true);
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Karachi",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const expPayload = {
      title: expTitle.trim(),
      category: expCategory,
      amount: numAmt,
      expenseDate: todayStr,
      note: expNote.trim() || null,
    };
    try {
      if (!navigator.onLine) throw new Error("offline");
      const res = await fetchWithTimeout(
        `/api/t/${slug}/expenses`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(expPayload),
        },
        7000
      );
      if (res.status >= 500) {
        throw new Error("Server unreachable");
      }
      const data = await safeJson<{ error?: string }>(res);
      if (!res.ok) {
        toast.error(data?.error || "Failed to log expense");
        return;
      }
      toast.success("Expense logged");
      setExpTitle("");
      setExpAmount("");
      setExpNote("");
      await openExpensesModal();
    } catch {
      const tempId = -Date.now();
      const db = getOfflineDb();
      await db.expenses.put({
        id: tempId,
        tenant_slug: slug,
        title: expPayload.title,
        category: expPayload.category,
        amount: expPayload.amount,
        expense_date: todayStr,
        note: expPayload.note,
      });
      await enqueueSyncMutation({
        tenant_slug: slug,
        entity: "expense",
        action: "create",
        local_id: tempId,
        payload: expPayload,
      });
      await refreshPendingCount();
      setTodayExpenses((prev) => [
        {
          id: tempId,
          title: expPayload.title,
          category: expPayload.category,
          amount: expPayload.amount,
        },
        ...prev,
      ]);
      setTodayExpenseTotal((prev) => prev + expPayload.amount);
      setExpTitle("");
      setExpAmount("");
      setExpNote("");
      toast.info("Expense saved offline — will sync when online");
    } finally {
      setSavingExp(false);
    }
  }

  async function handleLogout() {
    try {
      localStorage.removeItem(`bk_active_session_${slug}`);
      localStorage.removeItem(`bk_offline_auth_${slug}`);
    } catch {
      // ignore
    }
    try {
      await fetchWithTimeout(
        `/api/t/${slug}/auth/logout`,
        { method: "POST" },
        3000
      );
    } catch {
      // allow logout even when offline
    }
    window.location.assign(`/${slug}/login`);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
      </div>
    );
  }

  return (
    <>
    <div className="no-print h-screen flex flex-col bg-stone-100 overflow-hidden">
      {/* Top Bar */}
      <header className="shrink-0 bg-white border-b border-stone-200 px-3 sm:px-5 min-h-14 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          {tenant?.logo_path ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tenant.logo_path}
              alt={tenant.name}
              className="h-9 w-auto max-w-[120px] object-contain shrink-0"
            />
          ) : (
            <div className="h-9 w-9 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0">
              <Store className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="font-bold text-stone-900 truncate text-sm leading-tight">
              {tenant?.name || slug}
            </div>
            <div className="text-[11px] text-stone-500 truncate">
              Cashier: <span className="font-medium">{user?.fullName}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <InstallPwaButton />

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              isOnline
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {isOnline ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isOnline ? "Online" : "Offline"}
            </span>
          </span>

          {pendingCount > 0 && (
            <button
              type="button"
              onClick={() => syncOfflineOrders(false)}
              disabled={syncing || !isOnline}
              className="inline-flex items-center gap-1.5 rounded-full bg-orange-600 px-3 py-1 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
              />
              Sync ({pendingCount})
            </button>
          )}

          <button
            type="button"
            onClick={openExpensesModal}
            className="flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <Wallet className="h-4 w-4 text-red-600" />
            <span className="hidden md:inline">Expenses</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCreditListSearch("");
              setCreditListModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <Users className="h-4 w-4 text-amber-600" />
            <span className="hidden md:inline">Credit</span>
          </button>

          <Link
            href={`/${slug}/orders`}
            className="flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <ClipboardList className="h-4 w-4 text-orange-600" />
            <span className="hidden md:inline">Orders</span>
          </Link>

          {user?.role === "admin" && (
            <Link
              href={`/${slug}/admin`}
              className="flex items-center gap-1.5 rounded-xl bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
            >
              <ShieldCheck className="h-4 w-4 text-orange-400" />
              <span className="hidden md:inline">Admin</span>
            </Link>
          )}

          <Link
            href={`/${slug}/account/password`}
            title="Change Password"
            className="flex items-center justify-center rounded-xl border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-50"
          >
            <KeyRound className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            className="flex items-center justify-center rounded-xl border border-stone-200 p-1.5 text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main 2-Pane Split */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left: Search, Categories & Product Grid */}
        <div
          className={`flex-1 min-h-0 flex flex-col min-w-0 overflow-hidden p-3 sm:p-4 gap-3 ${
            mobileView === "cart" ? "hidden lg:flex" : "flex"
          }`}
        >
          {/* Search & Categories */}
          <div className="shrink-0 space-y-2.5">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-stone-400" />
              <input
                ref={searchRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search menu items... (Press / to focus)"
                className="w-full rounded-2xl border border-stone-200 bg-white pl-11 pr-10 py-2.5 text-sm text-stone-900 placeholder-stone-400 shadow-sm focus:border-orange-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    searchRef.current?.focus();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                  aria-label="Clear search"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>

            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategoryId("all")}
                className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  selectedCategoryId === "all"
                    ? "bg-orange-600 text-white shadow-sm"
                    : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-50"
                }`}
              >
                All Items
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    selectedCategoryId === cat.id
                      ? "bg-orange-600 text-white shadow-sm"
                      : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-50"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Product Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto pr-1">
            {filteredProducts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-stone-400">
                <ShoppingBag className="h-12 w-12 mb-2 opacity-40" />
                <p className="text-sm font-medium">No matching products found</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                {filteredProducts.map((product) => {
                  const qtyInCart = cartMap.get(product.id) || 0;
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => addToCart(product)}
                      className={`group relative flex flex-col overflow-hidden rounded-2xl bg-white border text-left shadow-sm transition active:scale-[0.97] hover:shadow-md ${
                        qtyInCart > 0
                          ? "border-orange-500 ring-2 ring-orange-500/20"
                          : "border-stone-200"
                      }`}
                    >
                      <div className="relative h-28 w-full shrink-0 bg-stone-100 overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={
                            product.image_path ||
                            `/api/placeholder?name=${encodeURIComponent(
                              product.name
                            )}`
                          }
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                        {qtyInCart > 0 && (
                          <span className="absolute top-2 right-2 flex h-7 min-w-[28px] items-center justify-center rounded-full bg-orange-600 px-2 text-xs font-bold text-white shadow">
                            {qtyInCart}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 flex flex-col justify-between p-2.5">
                        <div className="text-sm font-semibold text-stone-900 line-clamp-2 leading-snug">
                          {product.name}
                        </div>
                        <div className="mt-1.5 text-sm font-bold text-orange-600">
                          {formatMoney(product.price, sym)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mobile Sticky Cart Summary Bar */}
          <div className="lg:hidden shrink-0 pt-1">
            <button
              type="button"
              onClick={() => setMobileView("cart")}
              className="w-full flex items-center justify-between rounded-2xl bg-stone-900 px-4 py-3.5 text-white shadow-lg active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-orange-400" />
                <span className="text-sm font-bold">
                  View Cart ({cart.reduce((s, i) => s + i.quantity, 0)})
                </span>
              </div>
              <span className="text-base font-extrabold text-orange-400">
                {formatMoney(totalAmount, sym)}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Cart Panel */}
        <aside
          className={`w-full lg:w-[390px] xl:w-[420px] shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-stone-200 flex-col flex-1 lg:flex-initial overflow-hidden ${
            mobileView === "cart" ? "flex" : "hidden lg:flex"
          }`}
        >
          {/* Cart Header */}
          <div className="shrink-0 px-4 py-3 border-b border-stone-200 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setMobileView("menu")}
                className="lg:hidden rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                ← Menu
              </button>
              <h2 className="text-base font-bold text-stone-900">
                Current Order
              </h2>
              <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-700">
                {cart.reduce((s, i) => s + i.quantity, 0)} items
              </span>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="text-xs font-semibold text-red-600 hover:text-red-700 px-2 py-1 rounded-lg hover:bg-red-50"
              >
                Clear Cart
              </button>
            )}
          </div>

          {/* Order Type & Table */}
          <div className="shrink-0 px-4 py-2.5 border-b border-stone-100 bg-stone-50/70 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOrderType("dine_in")}
                className={`rounded-xl py-2 text-xs font-bold border transition ${
                  orderType === "dine_in"
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-white text-stone-700 border-stone-200"
                }`}
              >
                Dine-In
              </button>
              <button
                type="button"
                onClick={() => setOrderType("takeaway")}
                className={`rounded-xl py-2 text-xs font-bold border transition ${
                  orderType === "takeaway"
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-white text-stone-700 border-stone-200"
                }`}
              >
                Takeaway
              </button>
            </div>
            <div className="flex gap-2">
              {orderType === "dine_in" && (
                <input
                  type="text"
                  value={tableNo}
                  onChange={(e) => setTableNo(e.target.value)}
                  placeholder="Table #"
                  className="w-24 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
                />
              )}
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Order note (optional)"
                className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Cart Items */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-2 divide-y divide-stone-100">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-stone-400 py-8">
                <p className="text-sm">Tap products to add to order</p>
              </div>
            ) : (
              cart.map((item) => {
                const lineTotal = fromCents(
                  toCents(item.product.price) * item.quantity
                );
                return (
                  <div
                    key={item.product.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-stone-900 truncate">
                        {item.product.name}
                      </div>
                      <div className="text-xs text-stone-500">
                        {formatMoney(item.product.price, sym)} each
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQty(item.product.id, -1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-7 text-center text-sm font-bold text-stone-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.product.id, 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="w-20 text-right text-sm font-bold text-stone-900">
                      {formatMoney(lineTotal, sym)}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.product.id)}
                      className="p-1.5 text-stone-400 hover:text-red-600"
                      aria-label="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Totals & Pay Actions */}
          <div className="shrink-0 border-t border-stone-200 bg-stone-50 p-4 space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span>
                <span>{formatMoney(fromCents(subtotalCents), sym)}</span>
              </div>
              <div className="flex items-center justify-between text-stone-600">
                <span>Discount ({sym})</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0"
                  className="w-24 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-right text-sm font-medium focus:border-orange-500 focus:outline-none"
                />
              </div>
              {taxPercent > 0 && (
                <div className="flex justify-between text-stone-600">
                  <span>Tax ({taxPercent}%)</span>
                  <span>{formatMoney(fromCents(taxCents), sym)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-extrabold text-stone-900 pt-1.5 border-t border-stone-200">
                <span>Total</span>
                <span className="text-orange-600">
                  {formatMoney(totalAmount, sym)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={openCashModal}
                className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-base font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-40"
              >
                <Banknote className="h-5 w-5" />
                Cash
              </button>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={openCreditModal}
                className="flex items-center justify-center gap-2 rounded-2xl bg-orange-600 py-3.5 text-base font-bold text-white shadow-sm hover:bg-orange-700 active:scale-[0.98] disabled:opacity-40"
              >
                <CreditCard className="h-5 w-5" />
                Credit
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Clear Cart Confirm */}
      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear Cart?"
        description="Remove all items from the current order?"
        confirmLabel="Clear Cart"
        danger
        onConfirm={clearCart}
        onCancel={() => setConfirmClearOpen(false)}
      />

      {/* Cash Payment Modal */}
      {paymentModal === "cash" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitOrder("cash", true);
            }}
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-stone-900">Cash Payment</h3>
              <button
                type="button"
                onClick={() => setPaymentModal(null)}
                className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-stone-50 p-4 text-center border border-stone-200">
              <div className="text-xs font-medium uppercase text-stone-500">
                Total Payable
              </div>
              <div className="text-3xl font-extrabold text-stone-900 mt-1">
                {formatMoney(totalAmount, sym)}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">
                Amount Received ({sym})
              </label>
              <input
                type="number"
                min={totalAmount}
                step="1"
                autoFocus
                value={cashReceivedInput}
                onChange={(e) => setCashReceivedInput(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-4 py-3 text-xl font-bold text-stone-900 focus:border-emerald-500 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {[totalAmount, 500, 1000, 2000, 5000].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCashReceivedInput(String(preset))}
                    className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    {idx === 0 ? "Exact" : `${sym} ${preset}`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3">
              <span className="text-sm font-semibold text-emerald-900">
                Change Due
              </span>
              <span className="text-xl font-extrabold text-emerald-700">
                {formatMoney(fromCents(changeDueCents), sym)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => submitOrder("cash", false)}
                disabled={submitting || cashReceivedCents < totalCents}
                className="rounded-2xl border border-emerald-600 bg-white py-3.5 text-sm font-bold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                Confirm
              </button>
              <button
                type="submit"
                disabled={submitting || cashReceivedCents < totalCents}
                className="rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Printer className="h-4 w-4" />
                )}
                Confirm &amp; Print
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Credit Payment Modal */}
      {paymentModal === "credit" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-stone-900">
                Credit Order (Khata)
              </h3>
              <button
                type="button"
                onClick={() => setPaymentModal(null)}
                className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-orange-50 p-3.5 text-center border border-orange-200">
              <div className="text-xs font-medium uppercase text-orange-700">
                Order Total
              </div>
              <div className="text-2xl font-extrabold text-orange-900 mt-0.5">
                {formatMoney(totalAmount, sym)}
              </div>
            </div>

            {!showNewCustomer ? (
              <>
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <div className="relative flex-1">
                    <Search className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Search customer..."
                      className="w-full rounded-xl border border-stone-300 pl-9 pr-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewCustomer(true)}
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-300 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    <UserPlus className="h-4 w-4" />
                    New
                  </button>
                </div>

                <div className="max-h-40 overflow-y-auto rounded-xl border border-stone-200 divide-y divide-stone-100">
                  {filteredCustomers.length === 0 ? (
                    <div className="p-4 text-center text-xs text-stone-400">
                      No customers found
                    </div>
                  ) : (
                    filteredCustomers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCustomerId(c.id)}
                        className={`w-full px-3 py-2.5 text-left text-sm flex items-center justify-between transition ${
                          selectedCustomerId === c.id
                            ? "bg-orange-50 text-orange-900 font-semibold"
                            : "hover:bg-stone-50"
                        }`}
                      >
                        <span>{c.name}</span>
                        <span className="text-xs text-stone-500">
                          {Number(c.balance || 0) > 0
                            ? `Due: ${formatMoney(Number(c.balance), sym)}`
                            : c.phone}
                        </span>
                      </button>
                    ))
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">
                    Paid Now ({sym}) — leave 0 for full credit
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={totalAmount}
                    step="1"
                    value={creditPaidNowInput}
                    onChange={(e) => setCreditPaidNowInput(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={submitting || !selectedCustomerId}
                    onClick={() => submitOrder("credit", false)}
                    className="rounded-2xl border border-orange-600 bg-white py-3.5 text-sm font-bold text-orange-700 hover:bg-orange-50 disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    Confirm
                  </button>
                  <button
                    type="button"
                    disabled={submitting || !selectedCustomerId}
                    onClick={() => submitOrder("credit", true)}
                    className="rounded-2xl bg-orange-600 py-3.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Printer className="h-4 w-4" />
                    )}
                    Confirm &amp; Print
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleCreateCustomer} className="space-y-3">
                <div className="text-sm font-bold text-stone-800">
                  Add New Customer
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  placeholder="Customer Name *"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  placeholder="Phone Number"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewCustomer(false)}
                    className="flex-1 rounded-xl border border-stone-300 py-2 text-sm font-medium"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={creatingCustomer}
                    className="flex-1 rounded-xl bg-orange-600 py-2 text-sm font-semibold text-white"
                  >
                    {creatingCustomer ? "Saving..." : "Save Customer"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* POS Quick Expenses Modal */}
      {expensesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-stone-900">
                  Today&apos;s Expenses
                </h3>
                <p className="text-xs text-stone-500">
                  Today Total:{" "}
                  <span className="font-bold text-red-600">
                    {formatMoney(todayExpenseTotal, sym)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpensesModalOpen(false)}
                className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleQuickExpense}
              className="rounded-2xl bg-stone-50 p-3.5 border border-stone-200 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="Expense title *"
                  className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                />
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="Kitchen Supplies">Kitchen Supplies</option>
                  <option value="Meat & Poultry">Meat &amp; Poultry</option>
                  <option value="Vegetables & Groceries">
                    Vegetables &amp; Groceries
                  </option>
                  <option value="Gas & Fuel">Gas &amp; Fuel</option>
                  <option value="Electricity & Utilities">
                    Electricity &amp; Utilities
                  </option>
                  <option value="Staff & Wages">Staff &amp; Wages</option>
                  <option value="Packaging">Packaging</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder={`Amount (${sym}) *`}
                  className="w-32 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold"
                />
                <input
                  type="text"
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  placeholder="Note (optional)"
                  className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={savingExp}
                  className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {savingExp ? "Saving..." : "Log"}
                </button>
              </div>
            </form>

            <div className="max-h-56 overflow-y-auto divide-y divide-stone-100 rounded-xl border border-stone-200">
              {todayExpenses.length === 0 ? (
                <div className="p-6 text-center text-xs text-stone-400">
                  No expenses logged today
                </div>
              ) : (
                todayExpenses.map((ex) => (
                  <div
                    key={ex.id}
                    className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold text-stone-900">
                        {ex.title}
                      </div>
                      <div className="text-stone-400">{ex.category}</div>
                    </div>
                    <div className="font-bold text-red-600">
                      {formatMoney(ex.amount, sym)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* POS Credited Customers Modal */}
      {creditListModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-stone-900">
                  Credited Customers (Due Balances)
                </h3>
                <p className="text-xs text-stone-500">
                  Total Receivable:{" "}
                  <span className="font-bold text-amber-700">
                    {formatMoney(
                      customers.reduce(
                        (s, c) => s + Math.max(0, Number(c.balance || 0)),
                        0
                      ),
                      sym
                    )}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreditListModalOpen(false)}
                className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative">
              <Search className="h-4 w-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={creditListSearch}
                onChange={(e) => setCreditListSearch(e.target.value)}
                placeholder="Search customer name or phone..."
                className="w-full rounded-xl border border-stone-300 pl-9 pr-3 py-2 text-xs"
              />
            </div>

            <div className="max-h-64 overflow-y-auto divide-y divide-stone-100 rounded-xl border border-stone-200">
              {customers
                .filter((c) => Number(c.balance || 0) > 0)
                .filter(
                  (c) =>
                    !creditListSearch.trim() ||
                    c.name
                      .toLowerCase()
                      .includes(creditListSearch.trim().toLowerCase()) ||
                    c.phone
                      .toLowerCase()
                      .includes(creditListSearch.trim().toLowerCase())
                ).length === 0 ? (
                <div className="p-6 text-center text-xs text-stone-400">
                  No customers with outstanding balance
                </div>
              ) : (
                customers
                  .filter((c) => Number(c.balance || 0) > 0)
                  .filter(
                    (c) =>
                      !creditListSearch.trim() ||
                      c.name
                        .toLowerCase()
                        .includes(creditListSearch.trim().toLowerCase()) ||
                      c.phone
                        .toLowerCase()
                        .includes(creditListSearch.trim().toLowerCase())
                  )
                  .map((c) => (
                    <div
                      key={c.id}
                      className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-stone-900">
                          {c.name}
                        </div>
                        <div className="text-stone-400">
                          {c.phone || "No phone"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-bold text-amber-700">
                          {formatMoney(Number(c.balance || 0), sym)}
                        </span>
                        {user?.role === "admin" && (
                          <Link
                            href={`/${slug}/admin/customers/${c.id}`}
                            className="rounded-lg border border-stone-200 px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                          >
                            Ledger
                          </Link>
                        )}
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>

    {/* In-page Offline Receipt Print Modal */}
    {offlineReceiptModal && settings && (
      <div className="fixed inset-0 z-[60] bg-stone-100 overflow-y-auto py-6 px-4">
        <div className="no-print max-w-md mx-auto mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setOfflineReceiptModal(null)}
            className="rounded-xl bg-white border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
          >
            ← Back to POS
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
          >
            <Printer className="h-4 w-4" />
            Print Receipt
          </button>
        </div>
        <ReceiptView
          order={offlineReceiptModal.order}
          items={offlineReceiptModal.items}
          customerBalance={null}
          settings={settings}
          formattedDate={new Date(
            offlineReceiptModal.order.created_at
          ).toLocaleString()}
        />
      </div>
    )}
    </>
  );
}
