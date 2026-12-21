export interface RiskAssessment {
  riskScore: number;
  reasons: string[];
  shouldFlag: boolean;
}

const FLAG_THRESHOLD = 50;

const SUSPICIOUS_PATTERNS: Array<{ pattern: RegExp; points: number; reason: string }> = [
  { pattern: /\b(upfront fee|registration fee|pay to apply|deposit required|quota d'iscrizione|pagare prima|წინასწარი გადახდა)\b/i, points: 45, reason: "Requests upfront fee or payment to apply" },
  { pattern: /\b(crypto|bitcoin|usdt|binance|western union|moneygram|gift card|wire transfer)\b/i, points: 40, reason: "Mentions risky payment methods (crypto/wire/gift card)" },
  { pattern: /\b(telegram only|whatsapp only|only whatsapp|solo whatsapp|solo telegram)\b/i, points: 30, reason: "Restricts communication to Telegram/WhatsApp only" },
  { pattern: /\b(guaranteed visa|100% visa|no documents needed|senza documenti|no contract cash)\b/i, points: 35, reason: "Makes unrealistic visa or off-the-books promises" },
  { pattern: /\b(bit\.ly|tinyurl\.com|t\.co|goo\.gl|cutt\.ly|rb\.gy)\b/i, points: 20, reason: "Contains URL shortener link" },
];

/**
 * Deterministic, rule-based anti-scam risk scorer for job listings.
 * Returns score (0-100), human-readable reasons, and whether to flag for admin moderation.
 */
export function scoreJobListing(input: {
  title?: string | null;
  description?: string | null;
  company?: string | null;
  city?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  isVerifiedEmployer?: boolean;
}): RiskAssessment {
  let riskScore = 0;
  const reasons: string[] = [];
  const text = `${input.title ?? ""}\n${input.description ?? ""}`;

  for (const rule of SUSPICIOUS_PATTERNS) {
    if (rule.pattern.test(text)) {
      riskScore += rule.points;
      reasons.push(rule.reason);
    }
  }

  const descLen = (input.description ?? "").trim().length;
  if (descLen < 30) {
    riskScore += 15;
    reasons.push("Description is unusually short (<30 characters)");
  }

  if (!input.city || !input.city.trim()) {
    riskScore += 10;
    reasons.push("Missing job location/city");
  }

  if (!input.company || !input.company.trim()) {
    riskScore += 10;
    reasons.push("Missing company name");
  }

  if (
    typeof input.salaryMin === "number" &&
    typeof input.salaryMax === "number" &&
    input.salaryMax > 0 &&
    input.salaryMin > input.salaryMax
  ) {
    riskScore += 15;
    reasons.push("Salary range is inverted (min > max)");
  }

  // Verified employers get a small trust discount (never overrides hard scam patterns above 80)
  if (input.isVerifiedEmployer && riskScore < 80) {
    riskScore = Math.max(0, riskScore - 15);
  }

  const clamped = Math.min(100, riskScore);
  return {
    riskScore: clamped,
    reasons,
    shouldFlag: clamped >= FLAG_THRESHOLD,
  };
}
