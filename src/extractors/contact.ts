import type { CheerioCrawlingContext } from "crawlee";
import type { RawHit } from "../types.js";

/** Use the exact cheerio type Crawlee hands to the request handler. */
type CheerioAPI = CheerioCrawlingContext["$"];
import {
  extractEmailsFromText,
  isLikelyValidEmail,
  normalizeEmail,
} from "./email.js";
import {
  findNameInText,
  findNameNearEmail,
  findTitleInText,
  nameFromEmailLocalPart,
} from "./name.js";

const BLOCK_SELECTOR =
  "address,li,td,th,p,span,h1,h2,h3,h4,h5,h6,figcaption,dd,dt,article,section,footer,div";

/** Tight context wins: short blocks give the most relevant name/title. */
const CONTEXT_LIMIT = 400;

function cleanContext(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, CONTEXT_LIMIT);
}

/**
 * Extract all contact hits from a single page. mailto links are mined first
 * (highest quality), then plain-text and obfuscated emails are associated with
 * the nearest name/title we can find.
 */
export function extractHits(
  $: CheerioAPI,
  sourceUrl: string,
  brandStop?: Set<string>,
): RawHit[] {
  const hits: RawHit[] = [];

  // ---- 1) mailto: links -------------------------------------------------
  $('a[href^="mailto:" i]').each((_, el) => {
    const href = $(el).attr("href") ?? "";
    const email = normalizeEmail(href);
    if (!isLikelyValidEmail(email)) return;

    const anchorText = $(el).text().trim();
    const block = $(el)
      .closest("li,td,div,p,article,section,address,footer")
      .first();
    const context = cleanContext(block.text() || anchorText);

    // Prefer a name in the link text, then near the email, then the email.
    const name =
      findNameInText(anchorText, brandStop) ??
      findNameNearEmail(context, email, brandStop) ??
      nameFromEmailLocalPart(email);
    const title = findTitleInText(context);

    hits.push({ email, via: "mailto", sourceUrl, name, title, context });
  });

  // Drop non-content + code nodes before scanning visible text. Code blocks
  // are a major source of false positives (decorators, example snippets).
  $("script,style,noscript,template,code,pre,kbd,samp").remove();

  // ---- 2) plain-text + obfuscated emails --------------------------------
  // Process shortest blocks first so the tightest context claims each email.
  const blocks = $(BLOCK_SELECTOR)
    .toArray()
    .map((el) => ({ el, text: $(el).text() }))
    .filter((b) => b.text.includes("@"))
    .sort((a, b) => a.text.length - b.text.length);

  const textSeen = new Set<string>();
  for (const { text } of blocks) {
    const found = extractEmailsFromText(text);
    if (found.length === 0) continue;
    const context = cleanContext(text);

    for (const { email, via } of found) {
      if (textSeen.has(email)) continue;
      textSeen.add(email);
      const name =
        findNameNearEmail(text, email, brandStop) ??
        nameFromEmailLocalPart(email);
      const title = findTitleInText(context);
      hits.push({ email, via, sourceUrl, name, title, context });
    }
  }

  return hits;
}
