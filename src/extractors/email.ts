import {
  JUNK_EMAIL_DOMAINS,
  JUNK_EMAIL_PATTERN,
  JUNK_LOCALPARTS,
  VALID_TLDS,
} from "../config.js";

/** Standard email matcher (intentionally a touch conservative). */
const EMAIL_RE =
  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;

/**
 * Obfuscated email matcher, e.g.:
 *   "john [at] site [dot] com"
 *   "john(at)site.com"
 *   "john AT site DOT com"
 */
const OBFUSCATED_RE =
  /([a-zA-Z0-9._%+-]+)\s*(?:\[at\]|\(at\)|\{at\}|\s+at\s+|@)\s*([a-zA-Z0-9.-]+)\s*(?:\[dot\]|\(dot\)|\{dot\}|\s+dot\s+|\.)\s*([a-zA-Z]{2,})/gi;

export interface FoundEmail {
  email: string;
  via: "text" | "obfuscated";
}

/** Lower-case, trim trailing punctuation, and strip surrounding junk. */
export function normalizeEmail(raw: string): string {
  return raw
    .trim()
    .replace(/^mailto:/i, "")
    .replace(/[?#].*$/, "") // drop mailto query params like ?subject=
    .replace(/[.,;:>)\]}'"]+$/, "")
    .toLowerCase();
}

/** True if the string looks like a usable, real email address. */
export function isLikelyValidEmail(email: string): boolean {
  if (!email.includes("@")) return false;
  const [local, domain] = email.split("@");
  if (!local || !domain) return false;
  if (!domain.includes(".")) return false;
  if (JUNK_EMAIL_PATTERN.test(email)) return false;
  if (JUNK_EMAIL_DOMAINS.includes(domain)) return false;
  if (JUNK_LOCALPARTS.has(local)) return false;
  // Reject things that are clearly hashed asset names or sentry keys.
  if (local.length > 64 || domain.length > 255) return false;
  if (/^[0-9a-f]{16,}$/.test(local)) return false;
  // The TLD must be a real one — kills code artifacts like
  // "@router.default", "puppeteer@19.x", "foo@module.handler".
  const tld = domain.split(".").pop() ?? "";
  if (!VALID_TLDS.has(tld)) return false;
  return true;
}

/** Extract plain-text emails from a blob of text. */
export function extractEmailsFromText(text: string): FoundEmail[] {
  const out: FoundEmail[] = [];
  const seen = new Set<string>();

  for (const m of text.matchAll(EMAIL_RE)) {
    const email = normalizeEmail(m[0]);
    if (isLikelyValidEmail(email) && !seen.has(email)) {
      seen.add(email);
      out.push({ email, via: "text" });
    }
  }

  for (const m of text.matchAll(OBFUSCATED_RE)) {
    const candidate = `${m[1]}@${m[2]}.${m[3]}`;
    const email = normalizeEmail(candidate);
    // Avoid double-counting things already matched as plain text.
    if (isLikelyValidEmail(email) && !seen.has(email)) {
      seen.add(email);
      out.push({ email, via: "obfuscated" });
    }
  }

  return out;
}
