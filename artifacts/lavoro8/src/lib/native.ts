/**
 * Single reusable native-mode detection helper for Capacitor Android/iOS.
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
