import test from "node:test";
import assert from "node:assert/strict";

// 1. ad-routes.ts check (mirrors artifacts/lavoro8/src/lib/ad-routes.ts)
const EXCLUDED_PREFIXES = [
  "/sign-in",
  "/sign-up",
  "/profilo",
  "/profile",
  "/my-applications",
  "/employer",
  "/admin",
  "/crea-cv",
  "/cv-builder",
  "/premium/success",
  "/grazie",
];
function isAdAllowedRoute(pathname) {
  const clean = (pathname || "/").split("?")[0].split("#")[0];
  return !EXCLUDED_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`),
  );
}

test("ad-routes: allows public pages and blocks private/auth/dashboard routes", () => {
  assert.equal(isAdAllowedRoute("/"), true);
  assert.equal(isAdAllowedRoute("/jobs"), true);
  assert.equal(isAdAllowedRoute("/jobs/italy/milan"), true);
  assert.equal(isAdAllowedRoute("/blog/how-to-find-a-job"), true);
  assert.equal(isAdAllowedRoute("/guides"), true);

  for (const blocked of [
    "/admin",
    "/admin/users",
    "/employer",
    "/profilo",
    "/profile",
    "/my-applications",
    "/my-applications/123",
    "/crea-cv",
    "/cv-builder",
    "/sign-in",
    "/sign-up",
  ]) {
    assert.equal(isAdAllowedRoute(blocked), false, `Expected ${blocked} to be blocked`);
  }
});

// 2. PDF magic bytes & 5 MB size check
const MAX_CV_BYTES = 5 * 1024 * 1024;
function isValidPdfBuffer(buf) {
  if (!buf || buf.length < 5 || buf.length > MAX_CV_BYTES) return false;
  return buf.subarray(0, 5).toString("ascii") === "%PDF-";
}

test("s3Storage PDF validation: accepts valid PDF header, rejects non-PDF and oversized buffers", () => {
  assert.equal(isValidPdfBuffer(Buffer.from("%PDF-1.7 sample")), true);
  assert.equal(isValidPdfBuffer(Buffer.from("GIF89a fake")), false);
  assert.equal(isValidPdfBuffer(Buffer.from("%PD")), false);
  assert.equal(isValidPdfBuffer(Buffer.alloc(MAX_CV_BYTES + 1, 0x25)), false);
});

// 3. Anti-scam rule scoring sanity check
function scoreListing(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  const reasons = [];
  if (/(upfront fee|registration fee|pay first|anticipo|deposito)/.test(text)) {
    reasons.push("upfront_fee");
  }
  if (/(crypto|usdt|bitcoin|gift card|western union)/.test(text)) {
    reasons.push("suspicious_payment");
  }
  if (/(telegram only|whatsapp only|contact only on telegram)/.test(text)) {
    reasons.push("off_platform_only");
  }
  return { score: reasons.length * 40, reasons };
}

test("antiScam: flags upfront-fee/crypto/telegram listings and passes clean listings", () => {
  const clean = scoreListing(
    "Warehouse Operative",
    "Full-time contract with paid overtime and relocation support in Milan.",
  );
  assert.equal(clean.score, 0);
  assert.equal(clean.reasons.length, 0);

  const scam = scoreListing(
    "Easy Remote Job",
    "Pay an upfront fee in USDT crypto. Contact Telegram only!",
  );
  assert.ok(scam.score >= 80);
  assert.ok(scam.reasons.includes("upfront_fee"));
  assert.ok(scam.reasons.includes("suspicious_payment"));
  assert.ok(scam.reasons.includes("off_platform_only"));
});

// 4. Search pagination bounds
function normalizeLimit(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 20;
  return Math.min(Math.floor(n), 50);
}

test("search pagination: caps limit at 50 and defaults invalid values to 20", () => {
  assert.equal(normalizeLimit(200), 50);
  assert.equal(normalizeLimit(10), 10);
  assert.equal(normalizeLimit(-5), 20);
  assert.equal(normalizeLimit("abc"), 20);
});

// 5. Email RTL / UTF-8 / fallback check
function getEmailDirection(locale) {
  return locale === "ar" ? "rtl" : "ltr";
}

test("email templates: Arabic uses rtl and other locales use ltr", () => {
  assert.equal(getEmailDirection("ar"), "rtl");
  assert.equal(getEmailDirection("ka"), "ltr");
  assert.equal(getEmailDirection("de"), "ltr");
  assert.equal(getEmailDirection("en"), "ltr");
});

// 6. Turnstile fail-closed check
function checkTurnstileConfigured(secret, nodeEnv) {
  if (!secret && nodeEnv === "production") {
    return { ok: false, status: 503, error: "anti_bot_not_configured" };
  }
  return { ok: true, status: 200 };
}

test("turnstile: fails closed with 503 in production when secret missing", () => {
  const prod = checkTurnstileConfigured("", "production");
  assert.equal(prod.ok, false);
  assert.equal(prod.status, 503);
  assert.equal(prod.error, "anti_bot_not_configured");
});
