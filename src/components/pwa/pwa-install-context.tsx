"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Download, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaInstallContextValue {
  canInstall: boolean;
  isIos: boolean;
  isInstalled: boolean;
  triggerInstall: () => Promise<void>;
}

const PwaInstallContext = createContext<PwaInstallContextValue>({
  canInstall: false,
  isIos: false,
  isInstalled: false,
  triggerInstall: async () => {},
});

export function usePwaInstall() {
  return useContext(PwaInstallContext);
}

const DISMISS_KEY = "overtime26_pwa_toast_dismissed";

export function PwaInstallProvider({ children }: { children: ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [showManualGuide, setShowManualGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;

    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua) && !("MSStream" in window);
    setIsIos(ios);

    const dismissed = localStorage.getItem(DISMISS_KEY) === "1";
    if (!standalone && !dismissed) {
      const timer = setTimeout(() => setShowToast(true), 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (localStorage.getItem(DISMISS_KEY) !== "1") {
        setShowToast(true);
      }
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowToast(false);
      setShowManualGuide(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  function dismissToast() {
    localStorage.setItem(DISMISS_KEY, "1");
    setShowToast(false);
    setShowManualGuide(false);
  }

  async function triggerInstall() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
        setShowToast(false);
      }
      setDeferredPrompt(null);
      return;
    }

    setShowManualGuide(true);
    setShowToast(true);
  }

  // Always show install button when not yet running as installed standalone app
  const canInstall = !isInstalled;

  return (
    <PwaInstallContext.Provider
      value={{ canInstall, isIos, isInstalled, triggerInstall }}
    >
      {children}

      {showToast && !isInstalled && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Smartphone className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Install OVERTIME 2026 App
                </p>
                <p className="text-xs text-slate-500">
                  {isIos
                    ? "Tap Share in Safari, then choose 'Add to Home Screen'."
                    : showManualGuide && !deferredPrompt
                      ? "Open your browser menu (⋮) and tap 'Install app' or 'Add to Home screen'."
                      : "Install for faster loading, full-screen view, and offline support."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Close install prompt"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={dismissToast}>
              Close
            </Button>
            {deferredPrompt && (
              <Button size="sm" onClick={triggerInstall}>
                <Download className="h-3.5 w-3.5" />
                <span>Install App</span>
              </Button>
            )}
          </div>
        </div>
      )}
    </PwaInstallContext.Provider>
  );
}
