import { useState, useEffect } from "react";
import { useLang } from "./lang-context";
import type { Lang } from "./i18n";

const CACHE_KEY = "lavoro8_tr_cache_v1";
const MAX_CACHE_ENTRIES = 600;
const MAX_CONCURRENT = 4;

// Normalized lang codes for translation APIs
const API_LANG_MAP: Record<string, string> = {
  zh: "zh-CN",
  he: "iw",
};

function mapLang(lang: string): string {
  return API_LANG_MAP[lang] ?? lang;
}

// Fast in-memory cache hydrated from localStorage
let memoryCache: Map<string, string> | null = null;
const inFlight = new Map<string, Promise<string>>();

type QueueTask = {
  run: () => Promise<void>;
};
const queue: QueueTask[] = [];
let activeCount = 0;

function drainQueue() {
  while (activeCount < MAX_CONCURRENT && queue.length > 0) {
    const task = queue.shift()!;
    activeCount++;
    task.run().finally(() => {
      activeCount--;
      drainQueue();
    });
  }
}

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    queue.push({
      run: async () => {
        try {
          resolve(await fn());
        } catch (err) {
          reject(err);
        }
      },
    });
    drainQueue();
  });
}

function getCache(): Map<string, string> {
  if (memoryCache) return memoryCache;
  memoryCache = new Map();
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const obj = JSON.parse(raw) as Record<string, string>;
        for (const [k, v] of Object.entries(obj)) {
          if (typeof v === "string") memoryCache.set(k, v);
        }
      }
    } catch {
      // ignore corrupted cache
    }
  }
  return memoryCache;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function persistCache() {
  if (typeof window === "undefined" || !memoryCache) return;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const entries = Array.from(memoryCache!.entries());
      const trimmed = entries.length > MAX_CACHE_ENTRIES
        ? entries.slice(entries.length - MAX_CACHE_ENTRIES)
        : entries;
      if (entries.length > MAX_CACHE_ENTRIES) {
        memoryCache = new Map(trimmed);
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(trimmed)));
    } catch {
      // ignore quota errors
    }
  }, 500);
}

function makeKey(text: string, targetLang: string): string {
  // Simple fast hash + length to keep localStorage compact
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) - h + text.charCodeAt(i)) | 0;
  }
  return `${targetLang}:${text.length}:${h >>> 0}`;
}

function shouldSkipTranslation(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 2) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^[\d\s€$£.,:;!?/()\-–—+@#%]+$/.test(trimmed)) return true;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  return false;
}

async function fetchGoogleTranslate(text: string, targetLang: string): Promise<string | null> {
  const tl = mapLang(targetLang);
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) return null;
  const data = await res.json();
  if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
  const translated = data[0]
    .map((seg: unknown) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : ""))
    .join("")
    .trim();
  return translated || null;
}

async function fetchMyMemory(text: string, targetLang: string): Promise<string | null> {
  // MyMemory has a 500-byte limit per request
  if (text.length > 450) return null;
  const tl = mapLang(targetLang);
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=autodetect|${encodeURIComponent(tl)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) return null;
  const data = await res.json();
  const translated = data?.responseData?.translatedText;
  if (typeof translated === "string" && translated.trim() && !translated.includes("PLEASE SELECT TWO DISTINCT LANGUAGES")) {
    return translated.trim();
  }
  return null;
}

/**
 * Splits long text into chunks under ~1200 chars on sentence/newline boundaries
 * so public translation endpoints never truncate long job descriptions.
 */
function chunkText(text: string, maxLen = 1200): string[] {
  if (text.length <= maxLen) return [text];
  const parts = text.split(/(?<=[.!?\n])\s+/);
  const chunks: string[] = [];
  let current = "";
  for (const part of parts) {
    if (part.length > maxLen) {
      if (current) {
        chunks.push(current.trim());
        current = "";
      }
      for (let i = 0; i < part.length; i += maxLen) {
        chunks.push(part.slice(i, i + maxLen));
      }
      continue;
    }
    if ((current + " " + part).length > maxLen) {
      if (current) chunks.push(current.trim());
      current = part;
    } else {
      current = current ? `${current} ${part}` : part;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export async function translateText(text: string, targetLang: string): Promise<string> {
  const trimmed = (text || "").trim();
  if (!trimmed || shouldSkipTranslation(trimmed)) return text || "";

  const cache = getCache();
  const key = makeKey(trimmed, targetLang);
  const cached = cache.get(key);
  if (cached) return cached;

  const existing = inFlight.get(key);
  if (existing) return existing;

  const promise = enqueue(async () => {
    try {
      const chunks = chunkText(trimmed, 1200);
      const translatedChunks: string[] = [];
      for (const chunk of chunks) {
        let out = await fetchGoogleTranslate(chunk, targetLang).catch(() => null);
        if (!out) {
          out = await fetchMyMemory(chunk, targetLang).catch(() => null);
        }
        translatedChunks.push(out || chunk);
      }
      const result = translatedChunks.join(" ").trim();
      if (result && result !== trimmed) {
        cache.set(key, result);
        persistCache();
      } else if (result) {
        // Cache identical result too (e.g. text already in targetLang) so we don't re-request
        cache.set(key, result);
        persistCache();
      }
      return result || text;
    } finally {
      inFlight.delete(key);
    }
  });

  inFlight.set(key, promise);
  return promise;
}

/**
 * Strips enriched boilerplate HTML if present, returning clean plain job text.
 */
export function extractPlainJobDescription(raw?: string | null): string {
  if (!raw) return "";
  let text = raw.trim();
  if (text.includes("<h4") || text.includes("Informazioni sull'Azienda")) {
    const match = text.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    if (match && match[1]) text = match[1];
  }
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * React hook that automatically translates any text (job title, description,
 * contract type, hardcoded label) into the active site language.
 * Uses pre-translated value immediately if provided.
 */
export function useAutoTranslate(
  text?: string | null,
  preTranslated?: string | null,
  overrideLang?: Lang
): string {
  const { lang: ctxLang } = useLang();
  const targetLang = overrideLang ?? ctxLang;
  const source = (text ?? "").trim();

  const [translated, setTranslated] = useState<string>(() => {
    if (preTranslated) return preTranslated;
    if (!source || shouldSkipTranslation(source)) return text ?? "";
    const cached = getCache().get(makeKey(source, targetLang));
    return cached ?? (text ?? "");
  });

  useEffect(() => {
    if (preTranslated) {
      setTranslated(preTranslated);
      return;
    }
    if (!source || shouldSkipTranslation(source)) {
      setTranslated(text ?? "");
      return;
    }
    const cached = getCache().get(makeKey(source, targetLang));
    if (cached) {
      setTranslated(cached);
      return;
    }
    // Show source while translating
    setTranslated(text ?? "");
    let cancelled = false;
    translateText(source, targetLang).then((res) => {
      if (!cancelled) setTranslated(res);
    });
    return () => {
      cancelled = true;
    };
  }, [source, text, preTranslated, targetLang]);

  return translated;
}

// Common job category -> i18n key map for instant zero-latency translation
export const CATEGORY_I18N_KEY: Record<string, string> = {
  Magazzino: "catMagazzino",
  Logistica: "catLogistica",
  Rider: "catRider",
  Ristorante: "catRistorante",
  Hotel: "catHotel",
  Badante: "catBadante",
  Colf: "catColf",
  "Baby-sitter": "catBabysitter",
  Edilizia: "catEdilizia",
  Agricoltura: "catAgricoltura",
  Altro: "catAltro",
};

// Common contract type -> i18n key map for instant zero-latency translation
const CONTRACT_I18N_KEY: Record<string, string> = {
  "tempo determinato": "contractTempoDeterminato",
  "tempo indeterminato": "contractTempoIndeterminato",
  "part-time": "contractPartTime",
  "teilzeit": "contractPartTime",
  "stagionale": "contractStagionale",
  "a chiamata": "contractAChiamata",
  "apprendistato": "contractApprendistato",
};

export function useTranslatedCategory(category?: string | null): string {
  const { tr } = useLang();
  const key = category ? CATEGORY_I18N_KEY[category] : undefined;
  const fallback = key ? tr(key) : (category ?? "");
  return useAutoTranslate(key ? "" : category, key ? fallback : undefined);
}

export function useTranslatedContract(contract?: string | null): string {
  const { tr } = useLang();
  const normalized = (contract ?? "").trim().toLowerCase();
  const key = CONTRACT_I18N_KEY[normalized];
  const fromKey = key ? tr(key) : undefined;
  return useAutoTranslate(fromKey ? "" : contract, fromKey);
}

export type JobTranslationsMap = Record<string, {
  title?: string;
  description?: string;
  contractType?: string;
}>;
