/**
 * Single reusable native-mode detection & API base URL helper for Capacitor Android/iOS.
 * Returns true ONLY inside the native Capacitor shell; regular desktop and
 * mobile web browsers always receive false (100% untouched web behavior).
 */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  try {
    return Boolean(w.Capacitor?.isNativePlatform?.());
  } catch {
    return false;
  }
}

const NATIVE_API_BASE = (import.meta.env.VITE_API_URL || "https://lavoro8.com").replace(/\/+$/, "");

/**
 * Resolves relative `/api/...` paths cleanly inside Capacitor WebView (`https://localhost`)
 * while leaving regular web browsers using relative paths untouched.
 */
export function apiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (isNativeApp()) {
    return `${NATIVE_API_BASE}${normalized}`;
  }
  return normalized;
}
