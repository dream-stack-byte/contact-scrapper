import {
  AFFILIATE_EMAIL_LOCALPARTS,
  AFFILIATE_PAGE_KEYWORDS,
  AFFILIATE_ROLE_KEYWORDS,
  GENERIC_EMAIL_LOCALPARTS,
} from "./config.js";
import type { Contact, RawHit } from "./types.js";

function localPart(email: string): string {
  return email.split("@")[0].toLowerCase();
}

/** Score a single raw hit for affiliate-manager relevance. */
export function scoreHit(hit: RawHit): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];
  const local = localPart(hit.email);
  const url = hit.sourceUrl.toLowerCase();
  const title = (hit.title ?? "").toLowerCase();
  const context = (hit.context ?? "").toLowerCase();

  // Strongest signal: a role/title that screams "affiliate / partnerships".
  const roleMatch = AFFILIATE_ROLE_KEYWORDS.find((k) => title.includes(k));
  if (roleMatch) {
    score += 50;
    reasons.push(`title mentions "${roleMatch}"`);
  }

  // Email inbox dedicated to affiliates/partners/marketing.
  const localMatch = AFFILIATE_EMAIL_LOCALPARTS.find(
    (k) => local === k || local.startsWith(`${k}.`) || local.startsWith(`${k}-`),
  );
  if (localMatch) {
    score += 35;
    reasons.push(`inbox "${localMatch}@"`);
  } else if (GENERIC_EMAIL_LOCALPARTS.includes(local)) {
    score += 8;
    reasons.push(`generic inbox "${local}@"`);
  }

  // Found on an affiliate/partnership-themed page.
  const pageMatch = AFFILIATE_PAGE_KEYWORDS.find((k) => url.includes(k));
  if (pageMatch) {
    score += 20;
    reasons.push(`found on "${pageMatch}" page`);
  }

  // Affiliate keywords sitting in the surrounding text of the contact.
  if (!roleMatch) {
    const ctxMatch = AFFILIATE_ROLE_KEYWORDS.find((k) => context.includes(k));
    if (ctxMatch) {
      score += 15;
      reasons.push(`context mentions "${ctxMatch}"`);
    }
  }

  // A real human name attached makes outreach far more useful.
  if (hit.name) {
    score += 12;
    reasons.push("has a person name");
  }

  // mailto links are the most reliable source.
  if (hit.via === "mailto") {
    score += 5;
    reasons.push("from mailto link");
  }

  return { score, reasons };
}

/**
 * Merge raw hits into unique contacts keyed by email. When the same email
 * appears multiple times we keep the richest record and the highest score.
 */
export function dedupeAndScore(hits: RawHit[]): Contact[] {
  const byEmail = new Map<string, Contact>();

  for (const hit of hits) {
    const { score, reasons } = scoreHit(hit);
    const existing = byEmail.get(hit.email);

    if (!existing) {
      byEmail.set(hit.email, {
        email: hit.email,
        name: hit.name,
        title: hit.title,
        sourceUrl: hit.sourceUrl,
        via: hit.via,
        score,
        reasons,
      });
      continue;
    }

    // Enrich missing fields from later hits.
    if (!existing.name && hit.name) existing.name = hit.name;
    if (!existing.title && hit.title) existing.title = hit.title;

    // Keep the best score + its reasoning, preferring the higher-signal source.
    if (score > existing.score) {
      existing.score = score;
      existing.reasons = reasons;
      existing.sourceUrl = hit.sourceUrl;
      existing.via = hit.via;
    }
  }

  return [...byEmail.values()].sort((a, b) => b.score - a.score);
}
