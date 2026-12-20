import { useEffect } from "react";
import { useLocation } from "wouter";
import { isAdAllowedRoute } from "@/lib/ad-routes";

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

/**
 * Dynamically loads Google AdSense only on public ad-allowed routes
 * AND only after the user has explicitly accepted cookies.
 */
export function AdSenseLoader() {
  const [location] = useLocation();

  useEffect(() => {
    const loadIfAllowed = () => {
      if (!isAdAllowedRoute(location)) return;
      if (!hasAdConsent()) return;
      if (!ADSENSE_CLIENT || !ADSENSE_CLIENT.startsWith("ca-pub-") || ADSENSE_CLIENT.includes("XXXX")) return;
      if (document.getElementById(ADSENSE_SCRIPT_ID)) return;

      const script = document.createElement("script");
      script.id = ADSENSE_SCRIPT_ID;
      script.async = true;
      script.crossOrigin = "anonymous";
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADSENSE_CLIENT)}`;
      document.head.appendChild(script);
    };

    loadIfAllowed();
    window.addEventListener("storage", loadIfAllowed);
    return () => window.removeEventListener("storage", loadIfAllowed);
  }, [location]);

  return null;
}
