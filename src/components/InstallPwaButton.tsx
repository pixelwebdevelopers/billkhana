"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, X, Smartphone, Monitor } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface InstallPwaButtonProps {
  variant?: "compact" | "login";
  tenantName?: string;
}

export function InstallPwaButton({
  variant = "compact",
  tenantName,
}: InstallPwaButtonProps) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Boolean((window.navigator as any).standalone);

    if (standalone) {
      setInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent;
    const ios =
      /iPad|iPhone|iPod/.test(ua) ||
      (ua.includes("Mac") && "ontouchend" in document);
    setIsIos(ios);

    // Pick up early beforeinstallprompt captured in RootLayout <head>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const earlyPrompt = (window as any).__deferredPwaPrompt as
      | BeforeInstallPromptEvent
      | undefined;
    if (earlyPrompt) {
      setDeferredPrompt(earlyPrompt);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__deferredPwaPrompt = e;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setHelpModalOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  // Hide only when already running inside the installed standalone app
  if (installed) return null;
  // In compact POS header, show when native prompt is ready or on iOS
  if (variant === "compact" && !deferredPrompt && !isIos) return null;

  async function handleInstall() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }
    setHelpModalOpen(true);
  }

  return (
    <>
      {variant === "login" ? (
        <button
          type="button"
          onClick={handleInstall}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 py-2.5 text-sm font-semibold text-orange-700 hover:bg-orange-100 transition"
        >
          <Smartphone className="h-4 w-4" />
          Install {tenantName ? `${tenantName} App` : "POS App"}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleInstall}
          title="Install POS as App"
          className="inline-flex items-center gap-1.5 rounded-xl bg-orange-50 border border-orange-200 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-100 transition"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Install App</span>
        </button>
      )}

      {helpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-900">
                Install {tenantName || "POS App"}
              </h3>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIos ? (
              <ol className="space-y-2.5 text-sm text-stone-600">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-orange-600">1.</span>
                  <span>
                    Tap the <Share className="inline h-4 w-4 text-stone-800" />{" "}
                    <strong>Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-orange-600">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-orange-600">3.</span>
                  <span>
                    Tap <strong>Add</strong> to launch{" "}
                    {tenantName || "your POS"} as a standalone app.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="space-y-2.5 text-sm text-stone-600">
                <div className="flex items-start gap-2">
                  <Monitor className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
                  <span>
                    In <strong>Chrome / Edge</strong>, click the{" "}
                    <strong>Install</strong> icon in the address bar (top right)
                    or open Browser Menu →{" "}
                    <strong>Install {tenantName || "App"}</strong>.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <Smartphone className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
                  <span>
                    On <strong>Android Chrome</strong>, tap Menu (⋮) →{" "}
                    <strong>Add to Home screen</strong> /{" "}
                    <strong>Install app</strong>.
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setHelpModalOpen(false)}
              className="w-full rounded-xl bg-stone-900 py-2.5 text-sm font-semibold text-white"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
