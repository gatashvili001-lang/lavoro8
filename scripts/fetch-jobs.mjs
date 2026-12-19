/**
 * Automated job ingestion + pre-translation script for lavoro8.com
 * Runs every 20 minutes via GitHub Actions (.github/workflows/update-jobs.yml)
 * or manually: node scripts/fetch-jobs.mjs
 *
 * Output: artifacts/lavoro8/public/jobs-feed.json
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(__dirname, "..", "artifacts", "lavoro8", "public", "jobs-feed.json");

// Pre-translate ALL jobs into the highest-traffic languages.
// Existing translations from the previous jobs-feed.json are reused so only new/missing entries are translated.
const PRETRANSLATE_LANGS = ["it", "ka", "en", "de", "uk", "es", "fr"];
const TRANSLATE_CONCURRENCY = 6;

function inferCountry(location = "") {
  const loc = String(location).toLowerCase();
  if (/united states|usa|u\.s\.a|america|new york|los angeles|chicago|austin|san francisco|seattle|boston|miami/.test(loc)) return "US";
  if (/germany|deutschland|berlin|munich|münchen|hamburg|frankfurt|cologne|köln|düsseldorf|stuttgart/.test(loc)) return "DE";
  if (/france|paris|lyon|marseille|toulouse|nice|nantes|bordeaux/.test(loc)) return "FR";
  if (/spain|españa|madrid|barcelona|valencia|sevilla|bilbao/.test(loc)) return "ES";
  if (/italy|italia|rome|milan|milano|napoli|torino|bologna|firenze/.test(loc)) return "IT";
  if (/netherlands|amsterdam|rotterdam|utrecht|eindhoven|den haag/.test(loc)) return "NL";
  if (/belgium|brussels|antwerp|bruxelles|belgique/.test(loc)) return "BE";
  if (/austria|wien|vienna|graz|salzburg/.test(loc)) return "AT";
  if (/switzerland|zürich|zurich|geneva|bern|basel/.test(loc)) return "CH";
  if (/poland|polska|warsaw|krakow|wroclaw|gdansk/.test(loc)) return "PL";
  if (/romania|bucharest|cluj|timisoara/.test(loc)) return "RO";
  if (/\buk\b|london|manchester|birmingham|edinburgh|united kingdom|england|scotland/.test(loc)) return "GB";
  if (/portugal|lisbon|porto|braga/.test(loc)) return "PT";
  if (/georgia|tbilisi/.test(loc)) return "GE";
  if (/ukraine|kyiv|kharkiv|odessa/.test(loc)) return "UA";
  return "IT";
}

function inferCategory(tags = [], title = "", types = [], desc = "") {
  const text = [...tags, title, ...types, desc].join(" ").toLowerCase();
  if (/badante|caregiver|carer|pfleger|aide à domicile|home care|elder care|anziani/.test(text)) return "Badante";
  if (/colf|housekeeper|housekeeping|cleaning|pulizie|reinigung|femme de ménage/.test(text)) return "Colf";
  if (/babysit|childcare|nanny|bambini|kinderpflege/.test(text)) return "Baby-sitter";
  if (/warehouse|magazzin|lager|storekeeper|picking|packing|forklift|muletto/.test(text)) return "Magazzino";
  if (/logistic|trasport|driver|truck|fahr|chauffeur|spedition|delivery.*driver/.test(text)) return "Logistica";
  if (/rider|corriere|fahrradkurier|food.*deliver/.test(text)) return "Rider";
  if (/restaurant|cook|chef|kitchen|cucin|gastro|ristorante|barista|kellner|waiter|camerier/.test(text)) return "Ristorante";
  if (/hotel|hospitality|reception|albergo|zimmer/.test(text)) return "Hotel";
  if (/costruzion|edilizia|cantiere|muratore|idraulico|elettricista|plumber|electrician|construction/.test(text)) return "Edilizia";
  if (/agricol|harvest|raccolt|farm|erntehelfer/.test(text)) return "Agricoltura";
  if (/developer|engineer|software|frontend|backend|fullstack|devops|cloud|python|react|node|api\b|cyber|security|architect|\bai\b|machine learning|data scien|data analyst|\bml\b|\bllm\b|qa\b|testing/.test(text)) return "IT";
  if (/product manager|product owner|scrum|agile|project manager|program manager/.test(text)) return "Product";
  if (/marketing|seo|social media|content|copywrit|brand|growth|ads\b|campaign/.test(text)) return "Marketing";
  if (/sales|account executive|business dev|bdr|sdr|retail|commess|vendit|shop|store/.test(text)) return "Sales";
  if (/financ|accountant|contab|payroll|audit|tax|bank|bookkeep/.test(text)) return "Finance";
  if (/design|ui\/ux|ux\b|ui\b|graphic|figma|illustrator|video/.test(text)) return "Design";
  if (/customer support|customer success|helpdesk|support specialist|technical support|call center/.test(text)) return "Support";
  if (/teach|tutor|educat|instructor|school|trainer/.test(text)) return "Education";
  return "Altro";
}

function inferContract(types = []) {
  const text = types.join(" ").toLowerCase();
  if (text.includes("part")) return "Part-time";
  if (text.includes("contract") || text.includes("freelan")) return "Contratto";
  if (text.includes("intern")) return "Stage";
  if (text.includes("temporary") || text.includes("seasonal")) return "Stagionale";
  return "Full-time";
}

async function fetchJson(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    headers: { "User-Agent": "lavoro8.com job aggregator" },
  });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

async function translateSnippet(text, targetLang, attempt = 0) {
  if (!text || text.length < 2) return text;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (res.status === 429 && attempt < 2) {
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      return translateSnippet(text, targetLang, attempt + 1);
    }
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    return data[0].map((s) => (Array.isArray(s) && typeof s[0] === "string" ? s[0] : "")).join("").trim() || null;
  } catch {
    if (attempt < 1) {
      await new Promise((r) => setTimeout(r, 500));
      return translateSnippet(text, targetLang, attempt + 1);
    }
    return null;
  }
}

async function fetchAllSources() {
  const results = await Promise.allSettled([
    fetchJson("https://www.arbeitnow.com/api/job-board-api").then((d) =>
      (d.data || []).slice(0, 80).map((j) => ({
        id: `arb-${j.slug}`,
        title: j.title,
        company: j.company_name,
        location: j.location || "Europa",
        country: inferCountry(j.location),
        category: inferCategory(j.tags || [], j.title, j.job_types || [], (j.description || "").slice(0, 200)),
        contractType: inferContract(j.job_types || []),
        url: j.url,
        logo: j.logo || undefined,
        source: j.url,
        sourceName: "Arbeitnow",
        remote: Boolean(j.remote),
        tags: (j.tags || []).slice(0, 5),
        postedAt: new Date((j.created_at || Date.now() / 1000) * 1000).toISOString(),
        description: (j.description || "").slice(0, 3000),
      }))
    ),
    fetchJson("https://jobicy.com/api/v2/remote-jobs?count=50").then((d) =>
      (d.jobs || []).map((j) => {
        const loc = j.jobGeo || "USA / Europa";
        return {
          id: `jby-${j.id}`,
          title: j.jobTitle,
          company: j.companyName || "Azienda Verificata",
          location: loc,
          country: inferCountry(loc),
          category: inferCategory(j.jobCategory ? [j.jobCategory] : [], j.jobTitle, [j.jobType || ""], (j.jobDescription || "").slice(0, 200)),
          contractType: inferContract([j.jobType || ""]),
          url: j.url,
          logo: j.companyLogo || undefined,
          source: j.url,
          sourceName: "Jobicy",
          remote: true,
          tags: [j.jobCategory, j.jobLevel].filter(Boolean),
          postedAt: j.pubDate ? new Date(j.pubDate).toISOString() : new Date().toISOString(),
          description: (j.jobDescription || "").slice(0, 3000),
        };
      })
    ),
    fetchJson("https://remotive.com/api/remote-jobs?limit=50").then((d) =>
      (d.jobs || []).map((j) => {
        const loc = j.candidate_required_location || "USA / Europa";
        return {
          id: `rem-${j.id}`,
          title: j.title,
          company: j.company_name || "Azienda Verificata",
          location: loc,
          country: inferCountry(loc),
          category: inferCategory(j.tags || [], j.title, [j.job_type || ""], (j.description || "").slice(0, 200)),
          contractType: inferContract([j.job_type || ""]),
          url: j.url,
          logo: j.company_logo || undefined,
          source: j.url,
          sourceName: "Remotive",
          remote: true,
          tags: (j.tags || []).slice(0, 4),
          postedAt: j.publication_date ? new Date(j.publication_date).toISOString() : new Date().toISOString(),
          description: (j.description || "").slice(0, 3000),
        };
      })
    ),
    fetchJson("https://remoteok.com/api").then((d) =>
      (Array.isArray(d) ? d : [])
        .filter((j) => j && j.company && j.position)
        .slice(0, 40)
        .map((j) => {
          const loc = j.location || "USA / Remote";
          return {
            id: `rok-${j.id || j.slug}`,
            title: j.position,
            company: j.company,
            location: loc,
            country: inferCountry(loc),
            category: inferCategory(j.tags || [], j.position, [], (j.description || "").slice(0, 200)),
            contractType: "Full-time",
            url: j.url || `https://remoteok.com/remote-jobs/${j.id}`,
            logo: j.company_logo || undefined,
            source: j.url || "",
            sourceName: "RemoteOK",
            remote: true,
            tags: (j.tags || []).slice(0, 4),
            postedAt: j.date ? new Date(j.date).toISOString() : new Date().toISOString(),
            description: (j.description || "").slice(0, 3000),
          };
        })
    ),
    fetchJson("https://himalayas.app/jobs/api?limit=40").then((d) =>
      (d.jobs || []).map((j) => {
        const loc = j.locationRestrictions?.join(", ") || j.country || "USA / Europa";
        const applyUrl = j.applicationLink || j.applicationUrl || j.url || (j.companySlug && j.slug ? `https://himalayas.app/companies/${j.companySlug}/jobs/${j.slug}` : "");
        return {
          id: `him-${j.id || j.slug}`,
          title: j.title,
          company: j.companyName || "Azienda Verificata",
          location: loc,
          country: inferCountry(loc),
          category: inferCategory(j.categories || [], j.title, [j.employmentType || ""], (j.description || "").slice(0, 200)),
          contractType: inferContract([j.employmentType || ""]),
          url: applyUrl,
          logo: j.companyLogo || undefined,
          source: applyUrl,
          sourceName: "Himalayas",
          remote: true,
          tags: (j.categories || []).slice(0, 4),
          postedAt: j.pubDate ? new Date(j.pubDate).toISOString() : new Date().toISOString(),
          description: (j.description || "").slice(0, 3000),
        };
      })
    ),
  ]);

  const raw = [];
  for (const r of results) {
    if (r.status === "fulfilled") raw.push(...r.value);
    else console.warn("[fetch-jobs] source failed:", r.reason?.message || r.reason);
  }

  const seen = new Set();
  const seenIds = new Set();
  const maxAgeMs = 30 * 24 * 60 * 60 * 1000; // 30 days expiry
  const cutoff = Date.now() - maxAgeMs;
  const deduped = [];
  for (const j of raw) {
    if (!j || !j.title || !j.company) continue;
    const postedTs = new Date(j.postedAt).getTime();
    if (!Number.isNaN(postedTs) && postedTs < cutoff) continue; // prune expired jobs (>30 days)
    if (j.id && seenIds.has(j.id)) continue;
    const urlKey = (j.url || j.source || "").toLowerCase().trim();
    const key = `${j.title.toLowerCase().trim()}_${j.company.toLowerCase().trim()}`;
    if (seen.has(key) || (urlKey && seen.has(urlKey))) continue;
    seen.add(key);
    if (urlKey) seen.add(urlKey);
    if (j.id) seenIds.add(j.id);
    deduped.push(j);
  }

  deduped.sort((a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime());
  return deduped;
}

async function main() {
  // Load previous feed to reuse existing translations
  const prevMap = new Map();
  try {
    const prevRaw = await fs.readFile(OUT_FILE, "utf8");
    const prev = JSON.parse(prevRaw);
    for (const j of prev.jobs || []) {
      if (j.id && j.translations) prevMap.set(j.id, j.translations);
    }
  } catch {
    // first run
  }

  const jobs = await fetchAllSources();
  if (jobs.length === 0) {
    console.warn("[fetch-jobs] No jobs fetched; keeping previous feed.");
    return;
  }

  // Carry over cached translations & pre-translate titles for ALL jobs missing any target language
  const tasks = [];
  for (const j of jobs) {
    if (prevMap.has(j.id)) {
      j.translations = prevMap.get(j.id);
    }
    j.translations = j.translations || {};
    for (const lang of PRETRANSLATE_LANGS) {
      if (!j.translations[lang]?.title) {
        tasks.push({ job: j, lang });
      }
    }
  }

  console.log(`[fetch-jobs] Translating ${tasks.length} missing title entries (concurrency=${TRANSLATE_CONCURRENCY})...`);
  let cursor = 0;
  async function worker() {
    while (cursor < tasks.length) {
      const idx = cursor++;
      const { job, lang } = tasks[idx];
      const tTitle = await translateSnippet(job.title, lang);
      if (tTitle) {
        job.translations[lang] = { ...(job.translations[lang] || {}), title: tTitle };
      }
    }
  }
  await Promise.all(Array.from({ length: TRANSLATE_CONCURRENCY }, () => worker()));

  const payload = {
    updatedAt: new Date().toISOString(),
    intervalMinutes: 20,
    total: jobs.length,
    jobs,
  };

  await fs.mkdir(path.dirname(OUT_FILE), { recursive: true });
  await fs.writeFile(OUT_FILE, JSON.stringify(payload), "utf8");
  console.log(`[fetch-jobs] Saved ${jobs.length} jobs to ${OUT_FILE}`);
}

main().catch((err) => {
  console.error("[fetch-jobs] Fatal error:", err);
  process.exit(1);
});
