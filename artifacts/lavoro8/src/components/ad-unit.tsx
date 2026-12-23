import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { isAdAllowedRoute } from "@/lib/ad-routes";
import { isNativeApp } from "@/lib/native";

interface AdUnitProps {
  /** AdSense Publisher ID, e.g. "ca-pub-4337524588583476" */
  adClient?: string;
  /** AdSense Ad Slot ID, e.g. "1234567890" */
  adSlot?: string;
  /** Ad format (default: "auto") */
  adFormat?: "auto" | "fluid" | "rectangle" | "horizontal" | "vertical";
  /** Allow full-width responsive ads (default: true) */
  fullWidthResponsive?: boolean;
  className?: string;
}

const DEFAULT_CLIENT = import.meta.env.VITE_ADSENSE_CLIENT_ID ?? "";

/**
 * Reusable Google AdSense <AdUnit /> component.
 * Safely renders nothing until both a real `adClient` (not a placeholder)
 * and `adSlot` are provided, preventing empty layout boxes or console errors.
 */
export function AdUnit({
  adClient = DEFAULT_CLIENT,
  adSlot,
  adFormat = "auto",
  fullWidthResponsive = true,
  className = "",
}: AdUnitProps) {
  const pushedRef = useRef(false);
  const [location] = useLocation();
  const routeAllowed = !isNativeApp() && isAdAllowedRoute(location);

  const isValidClient =
    Boolean(adClient) &&
    adClient.startsWith("ca-pub-") &&
    !adClient.includes("XXXX");
  const isValidSlot = Boolean(adSlot) && !String(adSlot).includes("XXXX");

  useEffect(() => {
    if (!routeAllowed || !isValidClient || !isValidSlot || pushedRef.current) return;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // Ignore AdSense initialization errors (e.g. ad blockers)
    }
  }, [routeAllowed, isValidClient, isValidSlot]);

  if (!routeAllowed || !isValidClient || !isValidSlot) {
    return null;
  }

  return (
    <div className={`w-full overflow-hidden my-4 ${className}`} aria-label="Advertisement">
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={adClient}
        data-ad-slot={adSlot}
        data-ad-format={adFormat}
        data-full-width-responsive={fullWidthResponsive ? "true" : "false"}
      />
    </div>
  );
}
