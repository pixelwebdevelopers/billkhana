"use client";

import React, { useEffect } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle, RefreshCw, Store, LogIn } from "lucide-react";

export default function TenantError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const params = useParams<{ tenant?: string }>();
  const slug = params?.tenant;

  useEffect(() => {
    console.error("BillKhana tenant error:", error);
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
          {isOffline ? "Screen Not Cached Offline" : "Unable to Load Screen"}
        </h1>
        <p className="text-sm text-stone-600">
          {isOffline
            ? "You are currently offline. You can open the Offline POS terminal or retry once you are connected to the internet."
            : "Something interrupted loading this screen. Try again or open the POS terminal."}
        </p>
        <div className="flex flex-col gap-2.5 pt-2">
          {slug && (
            <button
              type="button"
              onClick={() => window.location.assign(`/${slug}/pos`)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold py-2.5 px-4 text-sm transition"
            >
              <Store className="h-4 w-4" />
              Open POS Terminal
            </button>
          )}
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => reset()}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 font-semibold py-2.5 px-4 text-sm transition"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
            {slug && (
              <button
                type="button"
                onClick={() => window.location.assign(`/${slug}/login`)}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 font-semibold py-2.5 px-4 text-sm transition"
              >
                <LogIn className="h-4 w-4" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
