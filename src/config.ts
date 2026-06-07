/**
 * Central configuration: keyword dictionaries that drive both link
 * prioritization (which pages to crawl) and contact scoring (which contacts
 * matter most to affiliate managers).
 */

/** URL path / link-text hints for pages likely to hold contact info. */
export const CONTACT_PAGE_KEYWORDS = [
  "contact",
  "contacts",
  "contact-us",
  "about",
  "about-us",
  "team",
  "our-team",
  "people",
  "staff",
  "leadership",
  "management",
  "company",
  "imprint",
  "impressum",
  "legal",
  "press",
  "media",
];

/**
 * High-value page hints specifically for affiliate / partnership outreach.
 * Pages matching these are crawled first and boost any contacts found there.
 */
export const AFFILIATE_PAGE_KEYWORDS = [
  "affiliate",
  "affiliates",
  "affiliation",
  "partner",
  "partners",
  "partnership",
  "partnerships",
  "advertise",
  "advertising",
  "advertiser",
  "publisher",
  "publishers",
  "influencer",
  "creator",
  "collaborate",
  "collaboration",
  "work-with-us",
  "business",
  "bizdev",
  "referral",
  "ambassador",
];

/**
 * Role / job-title terms that indicate the person handles affiliate or
 * partnership relationships. Used to score names + titles near an email.
 */
export const AFFILIATE_ROLE_KEYWORDS = [
  "affiliate",
  "affiliation",
  "partner",
  "partnership",
  "business development",
  "biz dev",
  "bizdev",
  "publisher",
  "advertis", // advertising / advertiser
  "media buy",
  "media buying",
  "performance marketing",
  "growth",
  "acquisition",
  "influencer",
  "brand partnership",
  "channel",
];

/** Email local-parts that are typically the right inbox for affiliate outreach. */
export const AFFILIATE_EMAIL_LOCALPARTS = [
  "affiliate",
  "affiliates",
  "partners",
  "partner",
  "partnership",
  "partnerships",
  "advertise",
  "advertising",
  "marketing",
  "bizdev",
  "business",
  "media",
  "press",
  "pr",
];

/** Generic inboxes that are useful but lower priority than a named/role inbox. */
export const GENERIC_EMAIL_LOCALPARTS = [
  "info",
  "hello",
  "contact",
  "support",
  "sales",
  "help",
  "admin",
  "office",
  "team",
  "enquiries",
  "inquiries",
];

/** File extensions we should never enqueue as crawl targets. */
export const SKIP_EXTENSIONS = [
  ".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".ico", ".bmp",
  ".pdf", ".zip", ".rar", ".7z", ".gz", ".tar",
  ".mp3", ".mp4", ".avi", ".mov", ".wmv", ".webm",
  ".css", ".js", ".json", ".xml", ".rss",
  ".woff", ".woff2", ".ttf", ".eot",
  ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
];

/** Email domains that are almost never real contacts (placeholders/assets). */
export const JUNK_EMAIL_DOMAINS = [
  "example.com",
  "example.org",
  "domain.com",
  "yourdomain.com",
  "sentry.io",
  "wixpress.com",
  "schema.org",
  "w3.org",
  "sentry-next.wixpress.com",
];

/** Image-ish local parts that signal a filename, not an email. */
export const JUNK_EMAIL_PATTERN = /\.(png|jpe?g|gif|webp|svg|ico|bmp|css|js)$/i;

/** Placeholder local parts commonly seen in form examples / code snippets. */
export const JUNK_LOCALPARTS = new Set([
  "your_email",
  "youremail",
  "your-email",
  "yourname",
  "your_name",
  "name",
  "email",
  "firstname",
  "lastname",
  "username",
  "user",
  "someone",
  "test",
  "test1",
  "demo",
  "sample",
  "no-reply",
  "noreply",
  "donotreply",
]);

/**
 * Allow-list of valid TLDs. The final domain label must be one of these,
 * which is the single most effective filter against code-snippet false
 * positives (e.g. "@router.default", "foo@module.handler", "x@19.x").
 */
export const VALID_TLDS = new Set([
  // generic
  "com", "org", "net", "edu", "gov", "mil", "int", "info", "biz", "name",
  "pro", "mobi", "tel", "asia", "coop", "aero", "jobs", "museum", "cat",
  // popular new gTLDs
  "io", "ai", "app", "dev", "co", "me", "tv", "xyz", "online", "site",
  "store", "shop", "tech", "blog", "club", "live", "life", "world", "global",
  "group", "agency", "media", "marketing", "network", "design", "studio",
  "digital", "cloud", "email", "page", "link", "fun", "vip", "today", "news",
  "academy", "solutions", "services", "company", "ventures", "capital",
  "finance", "fund", "games", "gg", "fm", "to", "cc", "ws", "social", "expert",
  // country codes
  "us", "uk", "ca", "au", "nz", "de", "fr", "es", "it", "nl", "be", "ch",
  "at", "se", "no", "fi", "dk", "ie", "pt", "gr", "pl", "cz", "sk", "hu",
  "ro", "bg", "hr", "si", "lt", "lv", "ee", "ru", "ua", "by", "tr", "il",
  "ae", "sa", "qa", "kw", "eg", "ma", "za", "ng", "ke", "in", "pk", "bd",
  "lk", "cn", "hk", "tw", "jp", "kr", "sg", "my", "th", "vn", "ph", "id",
  "br", "mx", "ar", "cl", "co", "pe", "ve", "uy", "eu", "is", "lu", "mt",
  "cy", "li", "mc", "md", "rs", "ba", "al", "ge", "az", "kz",
]);
