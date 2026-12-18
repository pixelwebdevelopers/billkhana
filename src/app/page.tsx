import React from "react";
import Link from "next/link";
import {
  Store,
  WifiOff,
  Printer,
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
    title: "Dedicated Business URLs",
    description:
      "Every business gets its own branded portal like billkhana.com/yourbusiness with isolated data, staff, and catalog.",
  },
  {
    icon: WifiOff,
    title: "Offline-First PWA POS",
    description:
      "Internet down? Keep billing counter, takeaway, or dine-in orders without interruption. Orders queue locally and auto-sync when online.",
  },
  {
    icon: Store,
    title: "Custom Logo & Branding",
    description:
      "Each business uploads its own logo, address, tax rate, currency symbol, and custom receipt footer.",
  },
  {
    icon: Printer,
    title: "Thermal Receipt Printing",
    description:
      "Supports 58mm, 76mm, 80mm thermal printers plus A5/A4 sheets, with single-bill or per-item slip modes.",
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
      "Track daily and monthly revenue, cash vs. credit split, top-selling items, expenses, and exportable reports.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      {/* Navigation */}
      <header className="sticky top-0 z-40 bg-[#f8f0ed] border-b border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 py-2 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/billkhana-logo.jpg"
              alt="BillKhana — POS For Every Business"
              className="h-11 sm:h-12 w-auto object-contain"
            />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-700">
            <a href="#features" className="hover:text-stone-950 transition">
              Features
            </a>
            <a href="#offline" className="hover:text-stone-950 transition">
              Offline PWA
            </a>
            <a href="#pricing" className="hover:text-stone-950 transition">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="#pricing"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 transition shadow-sm"
            >
              Get Started
            </a>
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
                BillKhana POS · For Every Business · Works Offline
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-stone-900 leading-[1.1]">
                Run Every Business on{" "}
                <span className="text-orange-600">BillKhana</span> — Even
                Without Internet.
              </h1>

              <p className="text-lg text-stone-600 max-w-2xl leading-relaxed">
                Launch branded POS portals in seconds for retail shops,
                restaurants, cafes, bakeries, and marts — with dedicated URLs,
                custom logos, thermal receipts, customer credit ledgers, and
                automatic offline-to-cloud sync.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="#pricing"
                  className="inline-flex items-center gap-2 rounded-2xl bg-orange-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-600/25 hover:bg-orange-700 transition"
                >
                  View Pricing
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#features"
                  className="inline-flex items-center gap-2 rounded-2xl border border-stone-300 bg-white px-6 py-3.5 text-sm font-bold text-stone-800 hover:bg-stone-100 transition"
                >
                  Explore Features
                </a>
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

            {/* Right Visual Preview */}
            <div className="lg:col-span-5">
              <div className="w-full rounded-3xl overflow-hidden bg-stone-900 shadow-2xl border border-stone-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/hero-dashboard.png"
                  alt="BillKhana Dashboard"
                  className="w-full h-auto object-contain"
                />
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
              Everything Your Business Needs, Built for Speed
            </h2>
            <p className="text-stone-600 mt-3">
              Whether you run a retail store, restaurant, cafe, or wholesale
              counter — get complete isolation, custom branding, and
              zero-downtime offline billing.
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
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-extrabold text-stone-900">
              Simple, Transparent Pricing
            </h2>
            <p className="text-stone-600 mt-3">
              No complicated tiers or hidden packages. Every business gets every
              feature at one flat rate.
            </p>
          </div>

          <div className="rounded-3xl bg-stone-900 text-white p-8 sm:p-10 shadow-2xl border border-stone-800">
            <div className="grid sm:grid-cols-2 gap-6 pb-8 border-b border-stone-800">
              <div className="rounded-2xl bg-stone-800/70 p-6 border border-stone-700/80">
                <div className="text-xs font-bold uppercase tracking-wider text-orange-400">
                  First-Time Setup
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold">5,000</span>
                  <span className="text-sm font-semibold text-stone-300">
                    PKR (One-Time)
                  </span>
                </div>
                <p className="text-xs text-stone-400 mt-2">
                  Includes dedicated business URL, logo &amp; branding setup,
                  catalog onboarding, and staff accounts.
                </p>
              </div>

              <div className="rounded-2xl bg-orange-600/15 p-6 border border-orange-500/40">
                <div className="text-xs font-bold uppercase tracking-wider text-orange-400">
                  Monthly Recurring
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold">3,000</span>
                  <span className="text-sm font-semibold text-stone-300">
                    PKR / month
                  </span>
                </div>
                <p className="text-xs text-stone-300 mt-2">
                  Flat monthly subscription for unlimited orders, offline PWA
                  sync, thermal printing, and cloud backups.
                </p>
              </div>
            </div>

            <div className="pt-8 grid sm:grid-cols-2 gap-4 text-sm">
              {[
                "Dedicated Business URL (billkhana.com/your-name)",
                "Offline-First PWA POS with Auto-Sync",
                "Custom Business Logo & Receipt Branding",
                "58mm, 76mm, 80mm Thermal & A4/A5 Printing",
                "Customer Credit Accounts & Ledger (Khata)",
                "Daily & Monthly Expenses Tracking",
                "Unlimited Staff & Cashier Accounts",
                "Real-Time Sales Dashboard & CSV Reports",
              ].map((feat) => (
                <div key={feat} className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span className="text-stone-200">{feat}</span>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-stone-800">
              <div className="text-xs text-stone-400">
                Simple one-time setup with flat monthly billing — all features included.
              </div>
              <a
                href="#features"
                className="rounded-xl bg-orange-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-orange-700 transition"
              >
                Explore All Features
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-stone-200 bg-stone-950 text-stone-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="sm:col-span-2 space-y-3">
            <div className="inline-block rounded-xl bg-[#f8f0ed] px-3 py-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/billkhana-logo.jpg"
                alt="BillKhana"
                className="h-9 w-auto object-contain"
              />
            </div>
            <p className="text-sm text-stone-400 max-w-md leading-relaxed">
              BillKhana POS helps retail stores, restaurants, cafes, and growing
              businesses manage sales, credit accounts, expenses, and thermal
              billing — online or offline.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
              Platform
            </h4>
            <ul className="space-y-2 text-sm text-stone-400">
              <li>
                <a href="#features" className="hover:text-white transition">
                  Features
                </a>
              </li>
              <li>
                <a href="#offline" className="hover:text-white transition">
                  Offline PWA
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-white transition">
                  Pricing (5,000 + 3,000 PKR)
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
              Capabilities
            </h4>
            <ul className="space-y-2 text-sm text-stone-400">
              <li>Offline-First PWA POS</li>
              <li>Thermal Receipt Printing</li>
              <li>Credit Accounts &amp; Expenses</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-stone-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-400">
            <div>
              © {new Date().getFullYear()} BillKhana Restaurant POS. All rights
              reserved.
            </div>
            <div>
              Developed by{" "}
              <a
                href="https://pixelwebdevelopers.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-orange-400 hover:text-orange-300 underline underline-offset-2"
              >
                Pixel Web Developers
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Button */}
      <a
        href="https://wa.me/923287623637"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp (+92 328 762 3637)"
        title="Chat on WhatsApp"
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-orange-600 text-white shadow-xl shadow-orange-600/35 hover:bg-orange-700 hover:scale-105 active:scale-95 transition"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 448 512"
          className="h-7 w-7 fill-current"
          aria-hidden="true"
        >
          <path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z" />
        </svg>
      </a>
    </div>
  );
}
