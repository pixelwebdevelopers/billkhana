import React from "react";
import Link from "next/link";
import {
  Store,
  WifiOff,
  Printer,
  ShieldCheck,
  BarChart3,
  Users,
  Globe,
  CheckCircle2,
  ArrowRight,
  Zap,
  RefreshCw,
  Layers,
} from "lucide-react";

const FEATURES = [
  {
    icon: Globe,
    title: "Dedicated Tenant URLs",
    description:
      "Every restaurant gets its own branded portal like billkhana.com/xyzrestaurant with isolated data, staff, and menu.",
  },
  {
    icon: WifiOff,
    title: "Offline-First PWA POS",
    description:
      "Internet down? Keep taking dine-in and takeaway orders without interruption. Orders queue locally and auto-sync when online.",
  },
  {
    icon: Store,
    title: "Custom Logo & Branding",
    description:
      "Each restaurant uploads its own logo, address, tax rate, currency symbol, and custom receipt footer.",
  },
  {
    icon: Printer,
    title: "Thermal Receipt Printing",
    description:
      "Supports 58mm, 76mm, 80mm thermal printers plus A5/A4 sheets, with single-bill or per-item kitchen slip modes.",
  },
  {
    icon: Users,
    title: "Customer Credit Ledger",
    description:
      "Built-in customer Khata & credit tracking with partial payments, balance history, and instant ledger statements.",
  },
  {
    icon: BarChart3,
    title: "Real-Time Sales & Reports",
    description:
      "Track daily and monthly revenue, cash vs. credit split, top-selling dishes, and exportable reports.",
  },
];

const PLANS = [
  {
    name: "Starter",
    price: "Rs. 2,500",
    period: "/month",
    description: "Perfect for single-counter cafes and fast food stalls.",
    features: [
      "Dedicated URL (billkhana.com/your-shop)",
      "Offline PWA POS with auto-sync",
      "Up to 2 staff accounts",
      "80mm & 58mm thermal receipts",
    ],
    highlighted: false,
  },
  {
    name: "Standard",
    price: "Rs. 4,500",
    period: "/month",
    description: "Ideal for busy dine-in & takeaway restaurants.",
    features: [
      "Everything in Starter",
      "Custom restaurant logo & branding",
      "Customer Credit Ledger (Khata)",
      "Up to 10 staff accounts & role control",
      "Daily & monthly analytics dashboard",
    ],
    highlighted: true,
  },
  {
    name: "Pro",
    price: "Rs. 8,000",
    period: "/month",
    description: "For high-volume kitchens & multi-cashier operations.",
    features: [
      "Everything in Standard",
      "Unlimited staff & cashier accounts",
      "Per-item kitchen slip printing",
      "Priority onboarding & backup support",
    ],
    highlighted: false,
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      {/* Navigation */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-orange-600 text-white flex items-center justify-center font-extrabold shadow-sm">
              BK
            </div>
            <span className="text-xl font-extrabold tracking-tight text-stone-900">
              Bill<span className="text-orange-600">Khana</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600">
            <a href="#features" className="hover:text-stone-900 transition">
              Features
            </a>
            <a href="#offline" className="hover:text-stone-900 transition">
              Offline PWA
            </a>
            <a href="#pricing" className="hover:text-stone-900 transition">
              Pricing
            </a>
            <Link
              href="/demo-kitchen"
              className="hover:text-orange-600 transition"
            >
              Live Demo POS
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/demo-kitchen"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100 transition"
            >
              Demo POS
            </Link>
            <Link
              href="/super-admin"
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800 transition"
            >
              <ShieldCheck className="h-4 w-4 text-orange-400" />
              Super Admin
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-orange-100 px-3.5 py-1.5 text-xs font-semibold text-orange-800">
                <Zap className="h-3.5 w-3.5" />
                Multi-Tenant Restaurant POS SaaS · Works Offline
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-stone-900 leading-[1.1]">
                Run Every Restaurant on{" "}
                <span className="text-orange-600">BillKhana</span> — Even
                Without Internet.
              </h1>

              <p className="text-lg text-stone-600 max-w-2xl leading-relaxed">
                Launch branded restaurant POS portals in seconds with dedicated
                URLs, custom logos, thermal receipt printing, customer credit
                ledgers, and automatic offline-to-cloud MySQL sync.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/super-admin"
                  className="inline-flex items-center gap-2 rounded-2xl bg-orange-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-600/25 hover:bg-orange-700 transition"
                >
                  Open SaaS Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/demo-kitchen"
                  className="inline-flex items-center gap-2 rounded-2xl border border-stone-300 bg-white px-6 py-3.5 text-sm font-bold text-stone-800 hover:bg-stone-100 transition"
                >
                  Try Demo Restaurant (/demo-kitchen)
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-4 text-xs font-medium text-stone-500">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Installable PWA
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  MySQL Auto-Migrations
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  1-Click Active / Inactive Subscriptions
                </span>
              </div>
            </div>

            {/* Right Visual Card */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-stone-900 p-6 text-white shadow-2xl border border-stone-800 space-y-5">
                <div className="flex items-center justify-between border-b border-stone-800 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-red-500" />
                    <span className="h-3 w-3 rounded-full bg-amber-400" />
                    <span className="h-3 w-3 rounded-full bg-emerald-500" />
                  </div>
                  <div className="rounded-lg bg-stone-800 px-3 py-1 text-xs font-mono text-stone-300">
                    billkhana.com/<span className="text-orange-400">xyzrestaurant</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-2xl bg-stone-800/80 p-4">
                    <div>
                      <div className="text-xs text-stone-400">
                        Tenant Status
                      </div>
                      <div className="font-bold text-base mt-0.5">
                        XYZ Restaurant & BBQ
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-500/20 text-emerald-300 px-3 py-1 text-xs font-semibold">
                      Active
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-stone-800/60 p-4">
                      <div className="text-xs text-stone-400">Sync Engine</div>
                      <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-amber-300">
                        <RefreshCw className="h-4 w-4" />
                        Offline Queue Ready
                      </div>
                    </div>
                    <div className="rounded-2xl bg-stone-800/60 p-4">
                      <div className="text-xs text-stone-400">Thermal Print</div>
                      <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-stone-100">
                        <Printer className="h-4 w-4 text-orange-400" />
                        80mm / 58mm
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 p-4 flex items-center justify-between">
                    <div>
                      <div className="text-xs text-orange-100">
                        Demo Credentials
                      </div>
                      <div className="text-sm font-bold">
                        /demo-kitchen · admin / admin123
                      </div>
                    </div>
                    <Link
                      href="/demo-kitchen"
                      className="rounded-xl bg-white text-stone-900 px-3.5 py-2 text-xs font-bold hover:bg-stone-100"
                    >
                      Launch
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-white border-y border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-12">
            <h2 className="text-3xl font-extrabold text-stone-900">
              Everything a Restaurant Needs, Multi-Tenant by Design
            </h2>
            <p className="text-stone-600 mt-3">
              Built from proven restaurant POS workflows with complete tenant
              isolation, custom branding, and zero-downtime offline resilience.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-stone-200 bg-stone-50/50 p-6 hover:border-orange-300 hover:bg-white transition"
                >
                  <div className="h-11 w-11 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-stone-900">
                    {f.title}
                  </h3>
                  <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                    {f.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Offline PWA Spotlight */}
      <section id="offline" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-3xl bg-stone-900 text-white p-8 sm:p-12 grid lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 text-amber-300 px-3 py-1 text-xs font-semibold">
                <WifiOff className="h-3.5 w-3.5" />
                Zero-Downtime Billing
              </div>
              <h2 className="text-3xl font-extrabold">
                Never Lose a Sale When Wi-Fi Drops
              </h2>
              <p className="text-stone-300 text-sm sm:text-base leading-relaxed">
                BillKhana installs directly onto Windows, macOS, Android, and
                iPad as a Progressive Web App (PWA). Menu items, categories,
                customers, and settings are cached in IndexedDB. When offline,
                orders are saved locally with instant receipt printing and
                automatically synced to MySQL the moment connectivity returns.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-stone-800 p-5 border border-stone-700">
                <Layers className="h-6 w-6 text-orange-400 mb-3" />
                <div className="font-bold text-sm">Local IndexedDB Cache</div>
                <p className="text-xs text-stone-400 mt-1">
                  Menu, prices, and customer list stay available even after a
                  full browser refresh offline.
                </p>
              </div>
              <div className="rounded-2xl bg-stone-800 p-5 border border-stone-700">
                <RefreshCw className="h-6 w-6 text-emerald-400 mb-3" />
                <div className="font-bold text-sm">Idempotent Auto-Sync</div>
                <p className="text-xs text-stone-400 mt-1">
                  Every offline bill carries a unique UUID so background retries
                  never create duplicate orders.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 bg-white border-t border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-extrabold text-stone-900">
              Simple SaaS Plans for Every Restaurant
            </h2>
            <p className="text-stone-600 mt-3">
              Activate or pause any restaurant subscription anytime from the
              BillKhana Super Admin dashboard.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-3xl p-7 border flex flex-col justify-between ${
                  plan.highlighted
                    ? "bg-stone-900 text-white border-stone-900 shadow-xl"
                    : "bg-stone-50 text-stone-900 border-stone-200"
                }`}
              >
                <div>
                  <div className="text-sm font-bold uppercase tracking-wider text-orange-500">
                    {plan.name}
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold">{plan.price}</span>
                    <span
                      className={`text-sm ${
                        plan.highlighted ? "text-stone-400" : "text-stone-500"
                      }`}
                    >
                      {plan.period}
                    </span>
                  </div>
                  <p
                    className={`text-sm mt-2 ${
                      plan.highlighted ? "text-stone-300" : "text-stone-600"
                    }`}
                  >
                    {plan.description}
                  </p>

                  <ul className="mt-6 space-y-2.5 text-sm">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/super-admin"
                  className={`mt-8 block text-center rounded-xl py-2.5 text-sm font-bold transition ${
                    plan.highlighted
                      ? "bg-orange-600 text-white hover:bg-orange-700"
                      : "bg-stone-900 text-white hover:bg-stone-800"
                  }`}
                >
                  Provision Tenant
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-stone-200 bg-stone-50 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-stone-500">
          <div className="font-semibold text-stone-800">
            BillKhana POS SaaS · Built for Restaurants
          </div>
          <div className="flex items-center gap-6">
            <Link href="/demo-kitchen" className="hover:text-stone-900">
              Demo Restaurant
            </Link>
            <Link href="/super-admin" className="hover:text-stone-900">
              Super Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
