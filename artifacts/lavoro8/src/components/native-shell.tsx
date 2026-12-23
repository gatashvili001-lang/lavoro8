import { useEffect, useState } from "react";
import { App as CapApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Network } from "@capacitor/network";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { WifiOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isNativeApp } from "@/lib/native";

/**
 * Native Capacitor shell runtime handlers.
 * Completely inactive on regular desktop and mobile web browsers.
 */
export function NativeShell() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (!isNativeApp()) return;

    // Status bar & splash screen
    void StatusBar.setStyle({ style: Style.Light }).catch(() => {});
    void StatusBar.setBackgroundColor({ color: "#1d4ed8" }).catch(() => {});
    void SplashScreen.hide().catch(() => {});

    // Hardware Back button: go back in history first, exit only on root route
    const backListenerPromise = CapApp.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack && window.location.pathname !== "/") {
        window.history.back();
      } else {
        void CapApp.minimizeApp().catch(() => CapApp.exitApp());
      }
    });

    // External link interceptor -> Chrome Custom Tabs (let mailto:/tel:/whatsapp: use native intents)
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        href.startsWith("whatsapp:") ||
        href.startsWith("/") ||
        href.startsWith("#")
      ) {
        return;
      }
      if (/^https?:\/\//i.test(href)) {
        try {
          const url = new URL(href);
          if (url.origin !== window.location.origin) {
            e.preventDefault();
            void Browser.open({ url: href });
          }
        } catch {
          // ignore malformed href
        }
      }
    };
    document.addEventListener("click", handleClick, true);

    // Network offline detection
    void Network.getStatus()
      .then((status) => setOffline(!status.connected))
      .catch(() => {});
    const netListenerPromise = Network.addListener("networkStatusChange", (status) => {
      setOffline(!status.connected);
    });

    return () => {
      document.removeEventListener("click", handleClick, true);
      void backListenerPromise.then((h) => h.remove()).catch(() => {});
      void netListenerPromise.then((h) => h.remove()).catch(() => {});
    };
  }, []);

  if (!isNativeApp() || !offline) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-background p-6 text-center space-y-4">
      <div className="w-16 h-16 rounded-2xl bg-blue-50 text-primary flex items-center justify-center">
        <WifiOff className="w-8 h-8" />
      </div>
      <div className="space-y-1 max-w-sm">
        <h2 className="text-xl font-bold font-display text-foreground">No Internet Connection</h2>
        <p className="text-sm text-muted-foreground">
          Check your Wi-Fi or mobile data and try again.
        </p>
      </div>
      <Button
        onClick={() => {
          void Network.getStatus()
            .then((s) => setOffline(!s.connected))
            .catch(() => setOffline(false));
        }}
        className="gap-2"
      >
        <RefreshCw className="w-4 h-4" />
        Retry
      </Button>
    </div>
  );
}
