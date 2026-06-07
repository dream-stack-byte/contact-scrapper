# Contact Scraper

A console (no-UI) contact scraper built in **TypeScript** on top of
[**Crawlee**](https://crawlee.dev). You paste a URL, it crawls the site
(prioritizing contact / about / affiliate / partner pages), and extracts the
**contact info affiliate managers care about** — names + email addresses — then
ranks them by how relevant each contact is for affiliate/partnership outreach.

## Why Crawlee

Crawlee is the de-facto TypeScript crawling framework. It gives us a managed
request queue with automatic deduplication, retries, concurrency control,
and built-in Cheerio HTML parsing — so the code can focus on extraction and
scoring instead of plumbing. For static/server-rendered pages it uses fast
HTTP + Cheerio (no browser needed).

## Install

```bash
npm install
```

Requires Node.js 18+.

## Usage

Pass a URL as an argument:

```bash
npm run scrape -- https://example.com
```

Or run with no URL and paste it when prompted:

```bash
npm run scrape
# > Paste a URL to scrape: example.com
```

### Options

| Flag | Alias | Default | Description |
|------|-------|---------|-------------|
| `--max-pages <n>`   | `-m` | `60` | Max pages to crawl |
| `--concurrency <n>` | `-c` | `8`  | Parallel requests |
| `--timeout <secs>`  | `-t` | `30` | Per-request timeout |
| `--all-domains`     |      | off  | Follow off-site links too (default: same domain only) |
| `--help`            | `-h` |      | Show help |

```bash
npm run scrape -- example.com -m 120 -c 12
```

## What it finds

For every page it mines:

- **`mailto:` links** (highest quality), with the name from the link text or
  surrounding block.
- **Plain-text emails**, with the nearest person name + job title.
- **Obfuscated emails** like `john [at] site [dot] com` / `john(at)site.com`.

Each contact is scored for **affiliate relevance**, boosted by:

- Job titles mentioning affiliate / partnership / business development / media
  buying / performance marketing, etc.
- Dedicated inboxes like `affiliates@`, `partners@`, `marketing@`, `bizdev@`.
- Being found on an affiliate / partners / advertise / contact page.
- Having a real person name attached.

Noise filters remove code snippets, asset filenames, placeholder addresses
(`your_email@…`), invalid TLDs, and the site's own brand words.

## Output

Results print to the console as a ranked table + a top-5 breakdown, and are
saved to:

```
output/<domain>-<timestamp>.json
output/<domain>-<timestamp>.csv
```

The CSV (`name,title,email,score,via,sourceUrl,reasons`) drops straight into a
spreadsheet or CRM.

## Database (Postgres)

If a database connection is configured, **every** scraped result (not just the
affiliate-relevant ones, and without dedup) is also stored in a `contacts`
table. The table + indexes are created automatically on first run.

1. Copy `.env.example` to `.env` and set your connection string:

```
DATABASE_URL=postgres://postgres:postgres@localhost:5432/contacts
```

(or set the standard `PGHOST` / `PGUSER` / `PGPASSWORD` / `PGDATABASE` vars).

2. Run a scrape — results are inserted automatically. Use `--no-db` to skip.

Schema:

```sql
CREATE TYPE contact_via AS ENUM ('mailto', 'text', 'obfuscated');

CREATE TABLE contacts (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        TEXT,
    title       TEXT,
    email       TEXT        NOT NULL,
    source_url  TEXT        NOT NULL,
    via         contact_via NOT NULL,
    score       INTEGER     NOT NULL,
    reasons     TEXT[]      NOT NULL DEFAULT '{}',
    start_url   TEXT,
    scraped_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Every row is kept (no `UNIQUE` on `email`), so the same address can appear
multiple times across pages/runs — distinguishable via `scraped_at`/`start_url`.

## Project layout

```
src/
  index.ts              CLI entry (arg or prompt) + run + save
  crawler.ts            Crawlee CheerioCrawler + link prioritization
  scoring.ts            Affiliate-relevance scoring + dedup
  config.ts             Keyword dictionaries, TLD allow-list, junk filters
  output.ts             Console table + JSON/CSV writers
  db.ts                 Postgres schema setup + insert of all results
  types.ts              Shared types
  extractors/
    email.ts            Email matching, normalization, validation
    name.ts             Name + job-title heuristics
    contact.ts          Per-page extraction (mailto + text)
```

## Notes & limits

- Name extraction is heuristic (no ML/NER). It works best on structured
  team/contact pages ("Name — Title — email"); on giant link lists it may leave
  `name` empty rather than guess wrong, which is intentional.
- This tool fetches HTML only. JS-rendered contact widgets won't be seen — swap
  `CheerioCrawler` for Crawlee's `PlaywrightCrawler` if you need a headless
  browser.
- Scrape responsibly: respect each site's terms and robots policy, and don't
  use harvested emails for unsolicited bulk mail.
```
