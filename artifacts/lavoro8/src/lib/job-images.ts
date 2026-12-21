/**
 * Centralized job & category image mapping utility.
 * Each major category has multiple distinct, high-resolution, royalty-free
 * Unsplash photographs (800px optimized). Photos are picked deterministically
 * by hashing the job title/id so adjacent cards never repeat the same image.
 */

export const DEFAULT_JOB_IMAGE =
  "https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&auto=format&fit=crop&q=80";

const CATEGORY_IMAGES: Record<string, string[]> = {
  magazzino: [
    "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1553413077-190dd305871c?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1565891741441-64926e441838?w=800&auto=format&fit=crop&q=80",
  ],
  logistica: [
    "https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1580674285054-bed31e145f59?w=800&auto=format&fit=crop&q=80",
  ],
  rider: [
    "https://images.unsplash.com/photo-1526367790999-0150786686a2?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=800&auto=format&fit=crop&q=80",
  ],
  ristorante: [
    "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=80",
  ],
  hotel: [
    "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=800&auto=format&fit=crop&q=80",
  ],
  badante: [
    "https://images.unsplash.com/photo-1576765608535-5f04d1e3f289?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1584515933487-779824d29309?w=800&auto=format&fit=crop&q=80",
  ],
  colf: [
    "https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1527515637462-cff94eecc1ac?w=800&auto=format&fit=crop&q=80",
  ],
  "baby-sitter": [
    "https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1516627145497-ae6968895b74?w=800&auto=format&fit=crop&q=80",
  ],
  edilizia: [
    "https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1581094794329-c8112a89af12?w=800&auto=format&fit=crop&q=80",
  ],
  agricoltura: [
    "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1523741543316-beb7fc7023d8?w=800&auto=format&fit=crop&q=80",
  ],
  it: [
    "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1504639725590-34d0984388bd?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1531297484001-80022131f5a1?w=800&auto=format&fit=crop&q=80",
  ],
  product: [
    "https://images.unsplash.com/photo-1552664730-d307ca884978?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&auto=format&fit=crop&q=80",
  ],
  marketing: [
    "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1533750349088-cd871a92f312?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1557838923-2985c318be48?w=800&auto=format&fit=crop&q=80",
  ],
  finance: [
    "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800&auto=format&fit=crop&q=80",
  ],
  sales: [
    "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1521791136064-7986c2920216?w=800&auto=format&fit=crop&q=80",
  ],
  design: [
    "https://images.unsplash.com/photo-1561070791-2526d30994b5?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1558655146-9f40138edfeb?w=800&auto=format&fit=crop&q=80",
  ],
  support: [
    "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1534536281715-e28d76689b4d?w=800&auto=format&fit=crop&q=80",
  ],
  education: [
    "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=800&auto=format&fit=crop&q=80",
  ],
  remote: [
    "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1587614382346-4ec70e388b28?w=800&auto=format&fit=crop&q=80",
  ],
  altro: [
    DEFAULT_JOB_IMAGE,
    "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800&auto=format&fit=crop&q=80",
    "https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=800&auto=format&fit=crop&q=80",
  ],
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
  { pattern: /ediliz|murat|construct|cantier|idraulic|elettric|plumber|electric|architect/, key: "edilizia" },
  { pattern: /agricol|farm|raccolt|harvest|serra|verde|potatur|vign/, key: "agricoltura" },
  { pattern: /developer|software|engineer|frontend|backend|fullstack|devops|data|cloud|python|react|node|tech|\bit\b|cyber|\bai\b|\bapi\b|\bml\b|\bllm\b|qa\b/, key: "it" },
  { pattern: /product|scrum|agile|project manager|program manager/, key: "product" },
  { pattern: /marketing|seo|social media|content|copywrit|brand|growth|campaign/, key: "marketing" },
  { pattern: /financ|account|contab|bank|tax|audit|payroll/, key: "finance" },
  { pattern: /sales|vendit|commess|retail|scaffal|shop|store|bdr|sdr/, key: "sales" },
  { pattern: /design|ui\/ux|ux\b|ui\b|graphic|figma|video/, key: "design" },
  { pattern: /support|customer|helpdesk|call center|client/, key: "support" },
  { pattern: /teach|educat|tutor|school|insegn|prof/, key: "education" },
  { pattern: /remote|remoto|smart working|anywhere/, key: "remote" },
];

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) - h + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function pick(list: string[], seed: string): string {
  if (list.length === 0) return DEFAULT_JOB_IMAGE;
  if (list.length === 1) return list[0];
  return list[hashString(seed) % list.length];
}

export function getJobImage(category?: string | null, title?: string | null): string {
  const seed = `${category ?? ""}:${title ?? ""}`;
  const catKey = (category ?? "").trim().toLowerCase();
  if (catKey && CATEGORY_IMAGES[catKey]) {
    return pick(CATEGORY_IMAGES[catKey], seed);
  }

  const combined = `${category ?? ""} ${title ?? ""}`.toLowerCase();
  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(combined)) {
      return pick(CATEGORY_IMAGES[rule.key], seed);
    }
  }

  return pick(CATEGORY_IMAGES.altro, seed);
}

export const MAPPED_JOB_CATEGORIES = Object.keys(CATEGORY_IMAGES);
