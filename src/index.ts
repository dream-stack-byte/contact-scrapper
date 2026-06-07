import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { scrape } from "./crawler.js";
import { printContacts, saveResults } from "./output.js";
import { hasDbConfig, saveToDatabase } from "./db.js";
import type { ScrapeOptions } from "./types.js";

interface CliArgs {
  url?: string;
  maxPages: number;
  concurrency: number;
  timeout: number;
  sameDomainOnly: boolean;
  noDb: boolean;
}

/** Load a local .env (if present) so DATABASE_URL etc. are picked up. */
function loadEnvFile(): void {
  try {
    process.loadEnvFile(".env");
  } catch {
    // No .env file — fall back to the real environment / PG* defaults.
  }
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    maxPages: 60,
    concurrency: 8,
    timeout: 30,
    sameDomainOnly: true,
    noDb: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--max-pages" || a === "-m") args.maxPages = Number(argv[++i]);
    else if (a === "--concurrency" || a === "-c") args.concurrency = Number(argv[++i]);
    else if (a === "--timeout" || a === "-t") args.timeout = Number(argv[++i]);
    else if (a === "--all-domains") args.sameDomainOnly = false;
    else if (a === "--no-db") args.noDb = true;
    else if (a === "--help" || a === "-h") {
      printHelp();
      process.exit(0);
    } else if (!a.startsWith("-")) args.url = a;
  }
  return args;
}

function printHelp(): void {
  console.log(`
Contact Scraper — find affiliate-relevant contacts (names + emails) on a site.

Usage:
  npm run scrape -- <url> [options]
  npm run scrape                      # then paste a URL when prompted

Options:
  -m, --max-pages <n>     Max pages to crawl        (default 60)
  -c, --concurrency <n>   Parallel requests         (default 8)
  -t, --timeout <secs>    Per-request timeout       (default 30)
      --all-domains       Follow links off-site too (default off)
      --no-db             Skip saving results to Postgres
  -h, --help              Show this help

Database:
  Set DATABASE_URL (or standard PG* env vars) to store every result in the
  "contacts" table. Example:
    DATABASE_URL=postgres://user:pass@localhost:5432/contacts

Examples:
  npm run scrape -- https://example.com
  npm run scrape -- example.com -m 120 -c 12
`);
}

/** Make sure the URL has a protocol; default to https. */
function normalizeUrl(raw: string): string | undefined {
  let url = raw.trim();
  if (!url) return undefined;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  try {
    return new URL(url).toString();
  } catch {
    return undefined;
  }
}

async function promptForUrl(): Promise<string | undefined> {
  const rl = readline.createInterface({ input, output });
  try {
    const answer = await rl.question("Paste a URL to scrape: ");
    return answer;
  } finally {
    rl.close();
  }
}

async function main(): Promise<void> {
  loadEnvFile();
  const args = parseArgs(process.argv.slice(2));

  let rawUrl = args.url;
  if (!rawUrl) rawUrl = await promptForUrl();

  const startUrl = rawUrl ? normalizeUrl(rawUrl) : undefined;
  if (!startUrl) {
    console.error("No valid URL provided. Run with --help for usage.");
    process.exit(1);
  }

  const opts: ScrapeOptions = {
    startUrl,
    maxPages: Number.isFinite(args.maxPages) ? args.maxPages : 60,
    maxConcurrency: Number.isFinite(args.concurrency) ? args.concurrency : 8,
    requestTimeoutSecs: Number.isFinite(args.timeout) ? args.timeout : 30,
    sameDomainOnly: args.sameDomainOnly,
  };

  const start = Date.now();
  const { contacts, pagesCrawled } = await scrape(opts);
  const secs = ((Date.now() - start) / 1000).toFixed(1);

  printContacts(contacts);

  const { jsonPath, csvPath } = await saveResults(contacts, startUrl);
  console.log(
    `Crawled ${pagesCrawled} page(s) in ${secs}s. ` +
      `Saved ${contacts.length} contact(s):`,
  );
  console.log(`  JSON: ${jsonPath}`);
  console.log(`  CSV:  ${csvPath}`);

  await persist(contacts, startUrl, args.noDb);
  console.log("");
}

/** Store all results in Postgres (best-effort; never fails the whole run). */
async function persist(
  contacts: Awaited<ReturnType<typeof scrape>>["contacts"],
  startUrl: string,
  noDb: boolean,
): Promise<void> {
  if (noDb) {
    console.log("  DB:   skipped (--no-db)");
    return;
  }
  if (!hasDbConfig()) {
    console.log(
      "  DB:   skipped (no DATABASE_URL / PG* env vars set — see --help)",
    );
    return;
  }
  try {
    const inserted = await saveToDatabase(contacts, startUrl);
    console.log(`  DB:   inserted ${inserted} row(s) into "contacts"`);
  } catch (err) {
    console.error(
      `  DB:   FAILED to save — ${err instanceof Error ? err.message : err}`,
    );
  }
}

main().catch((err) => {
  console.error("\nScrape failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
