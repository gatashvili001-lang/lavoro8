export interface TurnstileResult {
  ok: boolean;
  reason?: "anti_bot_not_configured" | "missing_token" | "verification_failed" | "network_error";
}

/**
 * Verifies a Cloudflare Turnstile token server-side.
 * Fails CLOSED in production when TURNSTILE_SECRET_KEY is missing.
 */
export async function verifyTurnstileToken(
  token?: string | null,
  remoteIp?: string | null,
): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      return { ok: false, reason: "anti_bot_not_configured" };
    }
    return { ok: false, reason: "anti_bot_not_configured" };
  }

  if (!token || typeof token !== "string" || token.trim().length === 0) {
    return { ok: false, reason: "missing_token" };
  }

  try {
    const form = new URLSearchParams({ secret, response: token.trim() });
    if (remoteIp) form.set("remoteip", remoteIp);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
    });
    if (!res.ok) return { ok: false, reason: "network_error" };

    const data = (await res.json()) as { success?: boolean };
    if (!data.success) return { ok: false, reason: "verification_failed" };
    return { ok: true };
  } catch {
    return { ok: false, reason: "network_error" };
  }
}
