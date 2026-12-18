import React from "react";
import type { Metadata } from "next";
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
  ShieldCheck,
  Headphones,
  Play,
  Rocket,
  ShoppingBag,
  ShoppingCart,
  LayoutDashboard,
  Settings,
  Package,
  Receipt,
  UserCog,
  Wallet,
  Banknote,
  CreditCard,
  TrendingUp,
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

export const metadata: Metadata = {
  manifest: "/manifest.webmanifest",
};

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
              className="inline-flex items-center gap-1.5 rounded-full bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 transition shadow-sm"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section
        className="relative overflow-hidden pt-12 pb-16 sm:pt-16 sm:pb-24 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/images/hero-bg.jpg')" }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Content */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-orange-100/90 border border-orange-200/80 px-4 py-1.5 text-xs font-semibold text-stone-800 shadow-xs">
                <Zap className="h-3.5 w-3.5 text-orange-600 fill-orange-600" />
                BillKhana 2.0 — Now with Offline Access!
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-slate-950 leading-[1.1]">
                Run Every Business on{" "}
                <span className="text-orange-600">BillKhana</span> — Even
                Without Internet.
              </h1>

              <p className="text-sm sm:text-lg text-stone-600 max-w-xl leading-relaxed">
                Launch branded POS portals in seconds for retail shops,
                restaurants, cafés, bakeries and more — with dedicated URLs,
                custom logos, thermal receipts, customer credit ledgers, and
                automatic offline-to-online sync.
              </p>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <a
                  href="#pricing"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-orange-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-600/25 hover:bg-orange-700 transition"
                >
                  View Pricing
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#features"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-stone-200 bg-white px-7 py-3.5 text-sm font-bold text-stone-900 shadow-sm hover:bg-stone-50 transition"
                >
                  <Play className="h-3.5 w-3.5 text-stone-800" />
                  Explore Features
                </a>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-x-6 gap-y-3 pt-4 border-t border-stone-200/70 text-xs font-medium text-stone-700">
                <span className="flex items-center gap-2">
                  <span className="h-6 w-6 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center">
                    <WifiOff className="h-3.5 w-3.5" />
                  </span>
                  Works Offline
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-6 w-6 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                  Secure &amp; Reliable
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-6 w-6 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center">
                    <Zap className="h-3.5 w-3.5 fill-orange-600" />
                  </span>
                  Fast &amp; Easy to Use
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-6 w-6 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center">
                    <Headphones className="h-3.5 w-3.5" />
                  </span>
                  Dedicated Support
                </span>
              </div>
            </div>

            {/* Right Visual Mockup */}
            <div className="lg:col-span-6 relative pt-6 pb-8 lg:py-4">
              {/* Top-right floating badge */}
              <div className="hidden sm:flex items-center gap-2.5 rounded-2xl bg-white px-4 py-2.5 shadow-xl border border-stone-100 absolute -top-2 right-4 z-20 rotate-2">
                <span className="h-7 w-7 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center">
                  <WifiOff className="h-4 w-4" />
                </span>
                <div className="text-xs font-bold text-stone-900 leading-tight">
                  100% Offline
                  <div className="font-semibold text-stone-600">Capability</div>
                </div>
              </div>

              {/* Curved arrow top-right */}
              <svg
                className="hidden sm:block absolute top-11 right-28 z-20 w-10 h-10 text-white/90 drop-shadow"
                viewBox="0 0 48 48"
                fill="none"
              >
                <path
                  d="M40 8C26 10 18 18 14 34M14 34L8 25M14 34L23 29"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              {/* Tilted Dashboard Frame */}
              <div className="relative z-10 rounded-2xl bg-white shadow-2xl border border-stone-200/90 overflow-hidden lg:-rotate-2 transition-transform duration-300">
                {/* Mobile-only compact dark header inside mockup */}
                <div className="flex sm:hidden items-center justify-between bg-stone-950 px-3.5 py-2.5">
                  <div className="text-sm font-extrabold tracking-tight">
                    <span className="text-white">Bill</span>
                    <span className="text-orange-500">Khana</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-orange-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                      Dashboard
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950 border border-emerald-700/60 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Online
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-12 sm:min-h-[330px]">
                  {/* Dark Sidebar (hidden on xs, visible sm+) */}
                  <div className="hidden sm:flex sm:col-span-3 bg-stone-950 text-stone-300 p-3 flex-col justify-between">
                    <div>
                      <div className="text-sm font-extrabold tracking-tight px-2 py-1.5 mb-2">
                        <span className="text-white">Bill</span>
                        <span className="text-orange-500">Khana</span>
                      </div>
                      <div className="space-y-0.5 text-[10.5px]">
                        <div className="flex items-center gap-2 rounded-lg bg-orange-600 text-white font-semibold px-2.5 py-1.5">
                          <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                          Dashboard
                        </div>
                        <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-stone-400">
                          <Package className="h-3.5 w-3.5 shrink-0" />
                          Products &amp; Menu
                        </div>
                        <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-stone-400">
                          <Receipt className="h-3.5 w-3.5 shrink-0" />
                          Orders / Sales
                        </div>
                        <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-stone-400">
                          <BarChart3 className="h-3.5 w-3.5 shrink-0" />
                          Reports
                        </div>
                        <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-stone-400">
                          <Wallet className="h-3.5 w-3.5 shrink-0" />
                          Expenses
                        </div>
                        <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-stone-400">
                          <Users className="h-3.5 w-3.5 shrink-0" />
                          Credit Accounts
                        </div>
                        <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-stone-400">
                          <UserCog className="h-3.5 w-3.5 shrink-0" />
                          Users
                        </div>
                        <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-stone-400">
                          <Settings className="h-3.5 w-3.5 shrink-0" />
                          Logo &amp; Settings
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Dashboard Main Area */}
                  <div className="col-span-12 sm:col-span-9 bg-stone-50/70 p-3 sm:p-4 space-y-3">
                    {/* Top row (hidden on mobile since compact dark bar handles it) */}
                    <div className="hidden sm:flex items-center justify-between">
                      <span className="text-sm font-bold text-stone-900">
                        Dashboard
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Online
                        </span>
                        <span className="h-6 w-6 rounded-full bg-stone-200 border border-stone-300 flex items-center justify-center text-[10px] font-bold text-stone-700">
                          BK
                        </span>
                      </div>
                    </div>

                    {/* KPI cards matching actual dashboard */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <div className="rounded-xl bg-white p-2.5 border border-stone-200/80 shadow-xs">
                        <div className="flex items-center gap-1.5 text-[10px] text-stone-500">
                          <TrendingUp className="h-3 w-3 text-orange-600" />
                          Today&apos;s Sales
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-stone-900 mt-1">
                          Rs. 10,620
                        </div>
                      </div>

                      <div className="rounded-xl bg-white p-2.5 border border-stone-200/80 shadow-xs">
                        <div className="flex items-center gap-1.5 text-[10px] text-stone-500">
                          <ShoppingBag className="h-3 w-3 text-blue-600" />
                          Today&apos;s Orders
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-stone-900 mt-1">
                          6
                        </div>
                      </div>

                      <div className="rounded-xl bg-white p-2.5 border border-stone-200/80 shadow-xs">
                        <div className="flex items-center gap-1.5 text-[10px] text-stone-500">
                          <Banknote className="h-3 w-3 text-emerald-600" />
                          Cash Collected
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-stone-900 mt-1">
                          Rs. 6,720
                        </div>
                      </div>

                      <div className="rounded-xl bg-white p-2.5 border border-stone-200/80 shadow-xs">
                        <div className="flex items-center gap-1.5 text-[10px] text-stone-500">
                          <CreditCard className="h-3 w-3 text-amber-600" />
                          Credit Given
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-stone-900 mt-1">
                          Rs. 3,900
                        </div>
                      </div>

                      <div className="hidden sm:block rounded-xl bg-white p-2.5 border border-stone-200/80 shadow-xs">
                        <div className="flex items-center gap-1.5 text-[10px] text-stone-500">
                          <ShoppingCart className="h-3 w-3 text-indigo-600" />
                          This Month
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-stone-900 mt-1">
                          Rs. 51,580
                        </div>
                      </div>

                      <div className="hidden sm:block rounded-xl bg-white p-2.5 border border-stone-200/80 shadow-xs">
                        <div className="flex items-center gap-1.5 text-[10px] text-stone-500">
                          <Wallet className="h-3 w-3 text-rose-600" />
                          Today&apos;s Expenses
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-stone-900 mt-1">
                          Rs. 1,500
                        </div>
                      </div>
                    </div>

                    {/* Charts Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      {/* Sales Trend Area Chart */}
                      <div className="sm:col-span-7 rounded-xl bg-white p-3 border border-stone-200/80 shadow-xs">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[11px] font-bold text-stone-900">
                            Sales Trend (7d)
                          </span>
                          <span className="rounded-md bg-stone-900 text-white px-2 py-0.5 text-[9px] font-bold">
                            Rs. 51,580
                          </span>
                        </div>
                        <svg viewBox="0 0 220 90" className="w-full h-24">
                          <defs>
                            <linearGradient
                              id="heroAreaGrad"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#ea580c"
                                stopOpacity="0.28"
                              />
                              <stop
                                offset="100%"
                                stopColor="#ea580c"
                                stopOpacity="0.02"
                              />
                            </linearGradient>
                          </defs>
                          <path
                            d="M10,70 C35,62 55,28 80,45 C105,62 125,22 150,30 C175,38 195,18 212,24 L212,82 L10,82 Z"
                            fill="url(#heroAreaGrad)"
                          />
                          <path
                            d="M10,70 C35,62 55,28 80,45 C105,62 125,22 150,30 C175,38 195,18 212,24"
                            fill="none"
                            stroke="#ea580c"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                          />
                          <circle
                            cx="148"
                            cy="30"
                            r="4"
                            fill="#ea580c"
                            stroke="#ffffff"
                            strokeWidth="1.5"
                          />
                        </svg>
                        <div className="flex justify-between text-[9px] text-stone-400 px-1">
                          <span>Mon</span>
                          <span>Tue</span>
                          <span>Wed</span>
                          <span>Thu</span>
                          <span>Fri</span>
                          <span>Sat</span>
                          <span>Sun</span>
                        </div>
                      </div>

                      {/* Cash vs Credit Donut */}
                      <div className="sm:col-span-5 rounded-xl bg-white p-3 border border-stone-200/80 shadow-xs flex flex-row sm:flex-col items-center sm:items-stretch justify-between gap-3">
                        <div className="sm:hidden">
                          <div className="text-[11px] font-bold text-stone-900 mb-1.5">
                            Cash vs Credit (7d)
                          </div>
                          <div className="space-y-1 text-[10px] text-stone-600">
                            <div className="flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                              Cash (68%)
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-orange-600" />
                              Credit (32%)
                            </div>
                          </div>
                        </div>
                        <div className="hidden sm:block text-[11px] font-bold text-stone-900">
                          Cash vs Credit (7d)
                        </div>
                        <div className="relative flex items-center justify-center my-1 shrink-0">
                          <svg viewBox="0 0 80 80" className="w-16 h-16 -rotate-90">
                            <circle
                              cx="40"
                              cy="40"
                              r="28"
                              fill="none"
                              stroke="#e7e5e4"
                              strokeWidth="9"
                            />
                            <circle
                              cx="40"
                              cy="40"
                              r="28"
                              fill="none"
                              stroke="#059669"
                              strokeWidth="9"
                              strokeDasharray="120 176"
                            />
                            <circle
                              cx="40"
                              cy="40"
                              r="28"
                              fill="none"
                              stroke="#ea580c"
                              strokeWidth="9"
                              strokeDasharray="56 176"
                              strokeDashoffset="-120"
                            />
                          </svg>
                          <span className="absolute text-xs font-extrabold text-stone-900">
                            68%
                          </span>
                        </div>
                        <div className="hidden sm:block space-y-0.5 text-[9px] text-stone-600">
                          <div className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                            Cash
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-orange-600" />
                            Credit
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Mobile-only 2-column callout badges */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:hidden">
                <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-md border border-stone-100">
                  <span className="h-6 w-6 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                    <WifiOff className="h-3.5 w-3.5" />
                  </span>
                  <div className="text-[11px] font-bold text-stone-900 leading-tight">
                    100% Offline
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-md border border-stone-100">
                  <span className="h-6 w-6 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                    <Rocket className="h-3.5 w-3.5" />
                  </span>
                  <div className="text-[11px] font-bold text-stone-900 leading-tight">
                    Grow Faster
                  </div>
                </div>
              </div>

              {/* Bottom-right floating badge */}
              <div className="hidden sm:flex items-center gap-2.5 rounded-2xl bg-white px-4 py-2.5 shadow-xl border border-stone-100 absolute -bottom-2 right-6 z-20 -rotate-2">
                <span className="h-7 w-7 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center">
                  <Rocket className="h-4 w-4" />
                </span>
                <div className="text-xs font-bold text-stone-900 leading-tight">
                  Grow Your
                  <div className="font-semibold text-stone-600">
                    Business Faster
                  </div>
                </div>
              </div>

              {/* Curved arrow bottom-right */}
              <svg
                className="hidden sm:block absolute bottom-6 right-0 z-20 w-9 h-9 text-orange-600"
                viewBox="0 0 48 48"
                fill="none"
              >
                <path
                  d="M12 40C26 38 34 30 38 14M38 14L30 20M38 14L42 23"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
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
