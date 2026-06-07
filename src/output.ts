import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Contact } from "./types.js";

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function toCsv(contacts: Contact[]): string {
  const header = ["name", "title", "email", "score", "via", "sourceUrl", "reasons"];
  const rows = contacts.map((c) =>
    [
      c.name ?? "",
      c.title ?? "",
      c.email,
      String(c.score),
      c.via,
      c.sourceUrl,
      c.reasons.join("; "),
    ]
      .map(csvEscape)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

/** Pretty-print the ranked contacts to the console. */
export function printContacts(contacts: Contact[]): void {
  if (contacts.length === 0) {
    console.log("\nNo contacts found.\n");
    return;
  }

  console.log(
    `\nFound ${contacts.length} contact${contacts.length === 1 ? "" : "s"} ` +
      `(ranked by affiliate relevance):\n`,
  );

  const rows = contacts.map((c, i) => ({
    "#": String(i + 1),
    Score: String(c.score),
    Name: truncate(c.name ?? "—", 24),
    Title: truncate(c.title ?? "—", 28),
    Email: truncate(c.email, 36),
  }));

  // console.table renders a clean grid in the terminal.
  console.table(rows);

  // Top picks get a more detailed, copy-friendly breakdown.
  console.log("Top matches:\n");
  for (const c of contacts.slice(0, 5)) {
    const who = c.name ? `${c.name}` : "(no name)";
    const role = c.title ? ` — ${c.title}` : "";
    console.log(`  • ${who}${role}`);
    console.log(`    ${c.email}  [score ${c.score}]`);
    console.log(`    why: ${c.reasons.join(", ") || "n/a"}`);
    console.log(`    src: ${c.sourceUrl}\n`);
  }
}

export interface SavedFiles {
  jsonPath: string;
  csvPath: string;
}

/** Persist results to output/<domain>-<timestamp>.{json,csv}. */
export async function saveResults(
  contacts: Contact[],
  startUrl: string,
): Promise<SavedFiles> {
  const dir = path.resolve("output");
  await mkdir(dir, { recursive: true });

  const host = (() => {
    try {
      return new URL(startUrl).hostname.replace(/^www\./, "");
    } catch {
      return "site";
    }
  })();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const base = `${host}-${stamp}`;

  const jsonPath = path.join(dir, `${base}.json`);
  const csvPath = path.join(dir, `${base}.csv`);

  await writeFile(jsonPath, JSON.stringify(contacts, null, 2), "utf8");
  await writeFile(csvPath, toCsv(contacts), "utf8");

  return { jsonPath, csvPath };
}
