import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { isAdAllowedRoute } from "@/lib/ad-routes";
import { isNativeApp } from "@/lib/native";

const NATIVE_KEY = "e0a17fae7a5e572939715cdd0dbf6ac6";
const NATIVE_SCRIPT_ID = `adsterra-native-${NATIVE_KEY}`;

/**
 * Adsterra Native Banner (responsive).
 * Loads its script once on mount and never renders on auth/admin/dashboard/CV routes.
 */
export function AdsterraNativeBanner({ className = "" }: { className?: string }) {
  const [location] = useLocation();
  const allowed = !isNativeApp() && isAdAllowedRoute(location);
  const loadedRef = useRef(false);

  useEffect(() => {
    if (!allowed || loadedRef.current) return;
    if (document.getElementById(NATIVE_SCRIPT_ID)) {
      loadedRef.current = true;
      return;
    }

    const script = document.createElement("script");
    script.id = NATIVE_SCRIPT_ID;
    script.async = true;
    script.setAttribute("fetchpriority", "high");
    script.setAttribute("data-cfasync", "false");
    script.src = `https://bauval.org/21/${NATIVE_KEY}`;
    document.body.appendChild(script);
    loadedRef.current = true;
  }, [allowed]);

  if (!allowed) return null;

  return (
    <div
      className={`w-full min-h-[120px] overflow-hidden my-6 flex justify-center ${className}`}
      aria-label="Sponsored content"
    >
      <div id={`container-${NATIVE_KEY}`} className="w-full max-w-5xl" />
    </div>
  );
}

function AdsterraIframeBanner({
  adKey,
  width,
  height,
  className = "",
}: {
  adKey: string;
  width: number;
  height: number;
  className?: string;
}) {
  const [location] = useLocation();
  if (isNativeApp() || !isAdAllowedRoute(location)) return null;

  const srcDoc = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>html,body{margin:0;padding:0;overflow:hidden;background:transparent;display:flex;justify-content:center;align-items:center;}</style>
  </head>
  <body>
    <script>
      atOptions = {
        'key' : '${adKey}',
        'format' : 'iframe',
        'height' : ${height},
        'width' : ${width},
        'params' : {}
      };
    </script>
    <script data-cfasync="false" src="https://bauval.org/22/${adKey}"></script>
  </body>
</html>`;

  return (
    <div
      className={`w-full my-5 justify-center overflow-hidden ${className}`}
      style={{ minHeight: height }}
      aria-label="Advertisement"
    >
      <iframe
        title={`Ad ${width}x${height}`}
        srcDoc={srcDoc}
        width={width}
        height={height}
        scrolling="no"
        frameBorder="0"
        loading="lazy"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        style={{ border: "none", overflow: "hidden", maxWidth: "100%" }}
      />
    </div>
  );
}

/** Desktop-only 728x90 Leaderboard (hidden on mobile to prevent horizontal overflow). */
export function AdsterraBanner728x90({ className = "" }: { className?: string }) {
  return (
    <AdsterraIframeBanner
      adKey="0cb197262e0649a1178eacdd7aff642f"
      width={728}
      height={90}
      className={`hidden md:flex ${className}`}
    />
  );
}

/** Responsive 300x250 Medium Rectangle (works on both desktop and mobile). */
export function AdsterraBanner300x250({ className = "" }: { className?: string }) {
  return (
    <AdsterraIframeBanner
      adKey="628fdc4cccc319ea8ca0eb3d96f112f7"
      width={300}
      height={250}
      className={`flex ${className}`}
    />
  );
}
