"use client";

import React, { useEffect } from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("BillKhana error:", error);
  }, [error]);

  const isOffline =
    typeof navigator !== "undefined" && navigator.onLine === false;

  return (
    <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm border border-stone-200 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-bold text-stone-900">
          {isOffline ? "Page Unavailable Offline" : "Something went wrong"}
        </h1>
        <p className="text-sm text-stone-600">
          {isOffline
            ? "You are currently offline and this screen has not been cached on this device yet. Connect to the internet once or return to a cached screen."
            : "An unexpected error occurred. Please try again or reload the page."}
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold py-2.5 px-4 text-sm transition"
          >
            <RefreshCw className="h-4 w-4" />
            Try Again
          </button>
          <button
            type="button"
            onClick={() => window.location.assign("/")}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 font-semibold py-2.5 px-4 text-sm transition"
          >
            <Home className="h-4 w-4" />
            Home
          </button>
        </div>
      </div>
    </div>
  );
}
