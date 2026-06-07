import { CheerioCrawler, Configuration, log, LogLevel } from "crawlee";
import {
  AFFILIATE_PAGE_KEYWORDS,
  CONTACT_PAGE_KEYWORDS,
  SKIP_EXTENSIONS,
} from "./config.js";
import { extractHits } from "./extractors/contact.js";
import type { Contact, RawHit, ScrapeOptions } from "./types.js";
import { dedupeAndScore } from "./scoring.js";

/** Globs that should be crawled first (likely to hold the contacts we want). */
function priorityGlobs(): string[] {
  return [...AFFILIATE_PAGE_KEYWORDS, ...CONTACT_PAGE_KEYWORDS].map(
    (k) => `**/*${k}*`,
  );
}

/** Globs for asset/file URLs we never want to enqueue. */
function excludeGlobs(): string[] {
  return SKIP_EXTENSIONS.map((ext) => `**/*${ext}`);
}

export interface ScrapeResult {
  contacts: Contact[];
  pagesCrawled: number;
}

export async function scrape(opts: ScrapeOptions): Promise<ScrapeResult> {
  log.setLevel(LogLevel.WARNING);

  // Keep each run isolated: don't persist queue/state between invocations.
  const config = new Configuration({ persistStorage: false });

  const hits: RawHit[] = [];
  let pagesCrawled = 0;

  const startHost = new URL(opts.startUrl).hostname;
  // Brand/site words (e.g. "python" from python.org) so they aren't mistaken
  // for a person's name in headings like "Python Job Board".
  const brandStop = new Set(
    startHost
      .replace(/^www\./, "")
      .split(".")
      .slice(0, -1)
      .flatMap((part) => part.split("-"))
      .filter((w) => w.length > 1),
  );
  const strategy = opts.sameDomainOnly ? "same-domain" : "all";
  const exclude = excludeGlobs();
  const globs = priorityGlobs();

  const crawler = new CheerioCrawler(
    {
      maxRequestsPerCrawl: opts.maxPages,
      maxConcurrency: opts.maxConcurrency,
      requestHandlerTimeoutSecs: opts.requestTimeoutSecs,
      maxRequestRetries: 1,
      async requestHandler({ request, $, enqueueLinks }) {
        pagesCrawled += 1;
        const pageHits = extractHits(
          $,
          request.loadedUrl ?? request.url,
          brandStop,
        );
        hits.push(...pageHits);
        process.stdout.write(
          `  ↳ [${pagesCrawled}/${opts.maxPages}] ${request.url} ` +
            `(+${pageHits.length} email${pageHits.length === 1 ? "" : "s"})\n`,
        );

        // High-value pages jump to the front of the queue.
        await enqueueLinks({ strategy, globs, exclude, forefront: true });
        // Everything else on the site, crawled afterwards.
        await enqueueLinks({ strategy, exclude });
      },
      failedRequestHandler({ request }) {
        log.warning(`Request failed: ${request.url}`);
      },
    },
    config,
  );

  console.log(`\nCrawling ${startHost} (up to ${opts.maxPages} pages)...\n`);
  await crawler.run([opts.startUrl]);

  return { contacts: dedupeAndScore(hits), pagesCrawled };
}
