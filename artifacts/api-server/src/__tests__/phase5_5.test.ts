import test from "node:test";
import assert from "node:assert/strict";
import { isAdAllowedRoute } from "../../../lavoro8/src/lib/ad-routes";
import { validatePdfBuffer, MAX_PDF_BYTES } from "../lib/s3Storage";
import { scoreJobListing } from "../lib/antiScam";
import { renderEmailLayout } from "../lib/email";
import { verifyTurnstileToken } from "../lib/turnstile";

test("ad-routes (real module): allows public routes and blocks private/auth/dashboard routes", () => {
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

test("s3Storage.validatePdfBuffer (real module): accepts valid PDF, rejects non-PDF and oversized", () => {
  assert.equal(validatePdfBuffer(Buffer.from("%PDF-1.7 sample"), "application/pdf").ok, true);
  assert.equal(validatePdfBuffer(Buffer.from("GIF89a fake"), "application/pdf").ok, false);
  assert.equal(validatePdfBuffer(Buffer.from("%PDF-1.7"), "image/png").ok, false);
  assert.equal(validatePdfBuffer(Buffer.alloc(MAX_PDF_BYTES + 1, 0x25), "application/pdf").ok, false);
});

test("antiScam.scoreJobListing (real module): flags scam signals and passes clean listings", () => {
  const clean = scoreJobListing({
    title: "Warehouse Operative",
    description: "Full-time contract with paid overtime and relocation support in Milan.",
    company: "Logistics SRL",
    city: "Milan",
    salaryMin: 1800,
    salaryMax: 2200,
  });
  assert.equal(clean.shouldFlag, false);

  const scam = scoreJobListing({
    title: "Easy Remote Job",
    description: "Pay an upfront fee in USDT crypto. Contact Telegram only!",
    company: "",
    city: "Remote",
    salaryMin: null,
    salaryMax: null,
  });
  assert.ok(scam.riskScore > 0);
  assert.ok(scam.reasons.length > 0);
});

test("email.renderEmailLayout (real module): renders rtl for Arabic and ltr for Georgian/English", () => {
  const arHtml = renderEmailLayout({
    locale: "ar",
    heading: "مرحبا",
    bodyText: "تم استلام طلبك",
  });
  assert.ok(arHtml.includes('dir="rtl"'));

  const kaHtml = renderEmailLayout({
    locale: "ka",
    heading: "გამარჯობა",
    bodyText: "თქვენი განაცხადი მიღებულია",
  });
  assert.ok(kaHtml.includes('dir="ltr"'));
  assert.ok(kaHtml.includes("გამარჯობა"));
});

test("turnstile.verifyTurnstileToken (real module): fails closed when secret missing in production", async () => {
  const prevSecret = process.env.TURNSTILE_SECRET_KEY;
  const prevEnv = process.env.NODE_ENV;
  delete process.env.TURNSTILE_SECRET_KEY;
  process.env.NODE_ENV = "production";
  try {
    const result = await verifyTurnstileToken("dummy-token");
    assert.equal(result.ok, false);
  } finally {
    if (prevSecret !== undefined) process.env.TURNSTILE_SECRET_KEY = prevSecret;
    else delete process.env.TURNSTILE_SECRET_KEY;
    if (prevEnv !== undefined) process.env.NODE_ENV = prevEnv;
    else delete process.env.NODE_ENV;
  }
});
