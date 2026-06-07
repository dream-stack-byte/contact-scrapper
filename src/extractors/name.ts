import { AFFILIATE_ROLE_KEYWORDS } from "../config.js";

/** A single name token: an uppercase-initial word (unicode aware). */
const NAME_TOKEN = "\\p{Lu}[\\p{Ll}'’\\-]+";
/** Optional middle initial like "A." */
const INITIAL = "\\p{Lu}\\.?";

/** Matches "John Doe", "Mary Jane Watson", "John A. Doe". */
const NAME_RE = new RegExp(
  `\\b(${NAME_TOKEN}(?:\\s+(?:${INITIAL}|${NAME_TOKEN})){1,2})\\b`,
  "gu",
);

/** Words that look like names but never are — filter these out. */
const NAME_STOPWORDS = new Set(
  [
    "privacy", "policy", "cookie", "cookies", "terms", "conditions",
    "contact", "about", "home", "email", "phone", "address", "copyright",
    "rights", "reserved", "all", "company", "team", "careers", "support",
    "newsletter", "subscribe", "follow", "menu", "search", "login", "sign",
    "register", "download", "read", "more", "learn", "click", "here",
    "welcome", "thank", "thanks", "hello", "monday", "tuesday", "wednesday",
    "thursday", "friday", "saturday", "sunday", "january", "february",
    "march", "april", "may", "june", "july", "august", "september",
    "october", "november", "december", "united", "states", "kingdom",
    "new", "york", "los", "angeles", "general", "data", "protection",
  ].map((w) => w.toLowerCase()),
);

function looksLikeRealName(candidate: string, extraStop?: Set<string>): boolean {
  const words = candidate.split(/\s+/);
  if (words.length < 2 || words.length > 3) return false;
  // Reject if any word (ignoring a trailing-initial) is a stopword or a
  // brand/site word (e.g. "Python" on python.org).
  for (const w of words) {
    const clean = w.replace(/\.$/, "").toLowerCase();
    if (clean.length > 1 && NAME_STOPWORDS.has(clean)) return false;
    if (extraStop && clean.length > 1 && extraStop.has(clean)) return false;
  }
  // Reject ALL-CAPS shouting blocks that slipped through.
  if (candidate === candidate.toUpperCase() && candidate.length > 6) {
    return false;
  }
  return true;
}

/** Pull the first plausible person name out of a block of text. */
export function findNameInText(
  text: string,
  extraStop?: Set<string>,
): string | undefined {
  if (!text) return undefined;
  const normalized = text.replace(/\s+/g, " ").trim();
  for (const m of normalized.matchAll(NAME_RE)) {
    const candidate = m[1].trim();
    if (looksLikeRealName(candidate, extraStop)) return candidate;
  }
  return undefined;
}

/**
 * Find a name *near* a given email within a block, picking the closest
 * plausible name. This avoids grabbing a distant page heading on
 * list/table-heavy pages (where many emails share one big block).
 */
export function findNameNearEmail(
  text: string,
  email: string,
  extraStop?: Set<string>,
): string | undefined {
  if (!text) return undefined;
  const normalized = text.replace(/\s+/g, " ").trim();
  const hay = normalized.toLowerCase();

  // Locate the email (or its local-part@) within the block text.
  let pos = hay.indexOf(email);
  if (pos === -1) pos = hay.indexOf(`${email.split("@")[0]}@`);
  if (pos === -1) return findNameInText(normalized, extraStop);

  let best: string | undefined;
  let bestDist = Infinity;
  for (const m of normalized.matchAll(NAME_RE)) {
    const candidate = m[1].trim();
    if (!looksLikeRealName(candidate, extraStop)) continue;
    const idx = m.index ?? 0;
    // Distance from the end of the name to the email position.
    const dist = Math.abs(pos - idx);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  // Only trust names that are reasonably close to the email.
  return bestDist <= 120 ? best : undefined;
}

/** Derive a name from the email local part, e.g. john.doe -> "John Doe". */
export function nameFromEmailLocalPart(email: string): string | undefined {
  const local = email.split("@")[0];
  // Only attempt when it's clearly a "first.last" / "first_last" style.
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length < 2 || parts.length > 3) return undefined;
  if (parts.some((p) => /\d/.test(p) || p.length < 2)) return undefined;
  return parts
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Find a job-title-like phrase near the contact. We look for any affiliate /
 * partnership role keyword and return the clause that contains it.
 */
export function findTitleInText(text: string): string | undefined {
  if (!text) return undefined;
  const normalized = text.replace(/\s+/g, " ").trim();
  const lower = normalized.toLowerCase();

  for (const kw of AFFILIATE_ROLE_KEYWORDS) {
    const idx = lower.indexOf(kw);
    if (idx === -1) continue;
    // Grab a window around the keyword and trim to a clean clause.
    const start = Math.max(0, idx - 40);
    const end = Math.min(normalized.length, idx + kw.length + 40);
    let snippet = normalized.slice(start, end);
    // Cut on obvious clause boundaries to keep the title tight.
    snippet = snippet.split(/[|•\n\r]|·| - | – /)[0];
    snippet = snippet.replace(/^[^\p{L}]+/u, "").replace(/[^\p{L}.]+$/u, "");
    if (snippet.length >= 3 && snippet.length <= 80) return snippet.trim();
  }
  return undefined;
}
