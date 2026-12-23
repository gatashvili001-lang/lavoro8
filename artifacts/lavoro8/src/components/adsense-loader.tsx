import { useEffect } from "react";
import { useLocation } from "wouter";
import { isAdAllowedRoute } from "@/lib/ad-routes";
import { isNativeApp } from "@/lib/native";

const ADSENSE_SCRIPT_ID = "lavoro8-adsense-script";
const ADSENSE_CLIENT =
  import.meta.env.VITE_ADSENSE_CLIENT_ID || "ca-pub-4337524588583476";

function hasAdConsent(): boolean {
  try {
    return localStorage.getItem("cookie-consent") === "accepted";
  } catch {
    return false;
  }
}

type AdsenseWindow = Window & {
  adsbygoogle?: { pauseAdRequests?: number } & unknown[];
};

/**
 * Dynamically loads Google AdSense only on public ad-allowed routes
 * AND only after the user has explicitly accepted cookies.
 * Pauses ad requests immediately on SPA navigation to private/auth routes,
 * and reacts in the same tab via the "lavoro8:consent-changed" event.
 */
export function AdSenseLoader() {
  const [location] = useLocation();

  useEffect(() => {
    const syncAdSenseState = () => {
      if (isNativeApp()) return;
      const w = window as AdsenseWindow;
      const allowed = isAdAllowedRoute(location) && hasAdConsent();

      if (!allowed) {
        if (w.adsbygoogle) {
          w.adsbygoogle.pauseAdRequests = 1;
        }
        return;
      }

      if (w.adsbygoogle) {
        w.adsbygoogle.pauseAdRequests = 0;
      }

      if (
        !ADSENSE_CLIENT ||
        !ADSENSE_CLIENT.startsWith("ca-pub-") ||
        ADSENSE_CLIENT.includes("XXXX")
      ) {
        return;
      }
      if (document.getElementById(ADSENSE_SCRIPT_ID)) return;

      const script = document.createElement("script");
      script.id = ADSENSE_SCRIPT_ID;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADSENSE_CLIENT)}`;
      document.head.appendChild(script);
    };

    syncAdSenseState();
    window.addEventListener("storage", syncAdSenseState);
    window.addEventListener("lavoro8:consent-changed", syncAdSenseState);
    return () => {
      window.removeEventListener("storage", syncAdSenseState);
      window.removeEventListener("lavoro8:consent-changed", syncAdSenseState);
    };
  }, [location]);

  return null;
}
