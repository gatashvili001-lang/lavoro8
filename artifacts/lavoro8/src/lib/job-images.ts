/**
 * Centralized job & category image mapping utility.
 * Maps job categories and title keywords to reliable, high-resolution,
 * royalty-free Unsplash photographs (optimized at 800px width).
 */

export const DEFAULT_JOB_IMAGE =
  "https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&auto=format&fit=crop&q=80";

const CATEGORY_IMAGES: Record<string, string> = {
  magazzino:
    "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&auto=format&fit=crop&q=80",
  logistica:
    "https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=800&auto=format&fit=crop&q=80",
  rider:
    "https://images.unsplash.com/photo-1526367790999-0150786686a2?w=800&auto=format&fit=crop&q=80",
  ristorante:
    "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&auto=format&fit=crop&q=80",
  hotel:
    "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&auto=format&fit=crop&q=80",
  badante:
    "https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?w=800&auto=format&fit=crop&q=80",
  colf:
    "https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=800&auto=format&fit=crop&q=80",
  "baby-sitter":
    "https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=800&auto=format&fit=crop&q=80",
  edilizia:
    "https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&auto=format&fit=crop&q=80",
  agricoltura:
    "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=800&auto=format&fit=crop&q=80",
  it:
    "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&auto=format&fit=crop&q=80",
  finance:
    "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800&auto=format&fit=crop&q=80",
  sales:
    "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=800&auto=format&fit=crop&q=80",
  support:
    "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=80",
  education:
    "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=800&auto=format&fit=crop&q=80",
  remote:
    "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800&auto=format&fit=crop&q=80",
  altro: DEFAULT_JOB_IMAGE,
};

const KEYWORD_RULES: Array<{ pattern: RegExp; key: keyof typeof CATEGORY_IMAGES }> = [
  { pattern: /magazzin|warehouse|lager|forklift|muletto|picker|packer|stock|imballagg/, key: "magazzino" },
  { pattern: /logist|driver|autist|truck|chauffeur|trasport|spedizion|camion|freight/, key: "logistica" },
  { pattern: /rider|corrier|courier|deliver|consegn|fattorin|bike|scooter/, key: "rider" },
  { pattern: /ristorant|restaurant|cook|cuoc|chef|cameri|waiter|barista|pizza|kitchen|cucin|gastro|food/, key: "ristorante" },
  { pattern: /hotel|hospitality|reception|albergo|housekeep|camere|turism/, key: "hotel" },
  { pattern: /badant|caregiv|assistenz|anzian|nurse|inferm|health|medic|care|pfleg/, key: "badante" },
  { pattern: /colf|puliz|clean|domest|maid|reinig/, key: "colf" },
  { pattern: /baby|babysit|nanny|childcare|bambin|kinder/, key: "baby-sitter" },
  { pattern: /ediliz|murat|construct|cantier|idraulic|elettric|plumber|electric|architect|engineer/, key: "edilizia" },
  { pattern: /agricol|farm|raccolt|harvest|serra|verde|potatur|vign/, key: "agricoltura" },
  { pattern: /developer|software|engineer|frontend|backend|fullstack|devops|data|cloud|python|react|node|tech|\bit\b|cyber/, key: "it" },
  { pattern: /financ|account|contab|bank|tax|audit|payroll/, key: "finance" },
  { pattern: /sales|market|vendit|commess|retail|scaffal|negzi|shop|store/, key: "sales" },
  { pattern: /support|customer|helpdesk|call center|client/, key: "support" },
  { pattern: /teach|educat|tutor|school|insegn|prof/, key: "education" },
  { pattern: /remote|remoto|smart working|anywhere/, key: "remote" },
];

export function getJobImage(category?: string | null, title?: string | null): string {
  const catKey = (category ?? "").trim().toLowerCase();
  if (catKey && CATEGORY_IMAGES[catKey]) {
    return CATEGORY_IMAGES[catKey];
  }

  const combined = `${category ?? ""} ${title ?? ""}`.toLowerCase();
  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(combined)) {
      return CATEGORY_IMAGES[rule.key];
    }
  }

  return DEFAULT_JOB_IMAGE;
}

export const MAPPED_JOB_CATEGORIES = Object.keys(CATEGORY_IMAGES);
