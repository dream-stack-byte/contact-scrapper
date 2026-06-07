export interface Contact {
  /** Best display name we could associate with the email, if any. */
  name?: string;
  /** Job title / role text found near the contact, if any. */
  title?: string;
  /** Normalized, lower-cased email address (unique key). */
  email: string;
  /** Page URL where this contact was discovered. */
  sourceUrl: string;
  /** How the email was found: a mailto link, page text, or obfuscated text. */
  via: "mailto" | "text" | "obfuscated";
  /** Affiliate relevance score (higher = more relevant to affiliate managers). */
  score: number;
  /** Human-readable reasons that contributed to the score. */
  reasons: string[];
}

export interface RawHit {
  name?: string;
  title?: string;
  email: string;
  sourceUrl: string;
  via: Contact["via"];
  /** Surrounding text used later for scoring (job titles, departments, etc.). */
  context?: string;
}

export interface ScrapeOptions {
  startUrl: string;
  maxPages: number;
  maxConcurrency: number;
  /** Only crawl within the same registrable domain as the start URL. */
  sameDomainOnly: boolean;
  requestTimeoutSecs: number;
}
