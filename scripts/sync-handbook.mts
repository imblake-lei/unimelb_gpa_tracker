/**
 * Offline annual UniMelb Handbook sync script (V3.3).
 *
 * Usage:
 *   npm run sync:handbook -- --year=2026 --dry-run
 *   npm run sync:handbook -- --year=2026 --codes=COMP20007,COMP30023
 *
 * Design principles:
 * - Runs offline once a year (frontend remains 100% static with zero runtime scraping).
 * - Uses polite standard HTTP requests with a small delay between requests.
 * - Strictly respects HTTP 403/429/WAF responses: never attempts to bypass anti-bot
 *   checks; logs a clear fallback notice and preserves existing local catalog data.
 */

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

type TermType = "S1" | "S2" | "Summer" | "Winter";

interface CatalogCourse {
  code: string;
  name: string;
  credits: number;
  level: 1 | 2 | 3;
  category: "Science" | "Breadth";
  semesters: TermType[];
  prerequisites: unknown;
  corequisites?: string[];
  antirequisites?: string[];
  syncedYear?: number;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const COURSES_PATH = path.resolve(__dirname, "../data/courses.json");

function parseCliArgs(argv: string[]) {
  const currentYear = new Date().getFullYear();
  let year = currentYear;
  let dryRun = false;
  let codesFilter: Set<string> | null = null;

  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("--year=")) {
      const parsed = Number(arg.slice("--year=".length));
      if (!Number.isNaN(parsed) && parsed >= 2020 && parsed <= 2035) {
        year = parsed;
      }
    } else if (arg.startsWith("--codes=")) {
      const list = arg
        .slice("--codes=".length)
        .split(",")
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean);
      if (list.length > 0) codesFilter = new Set(list);
    }
  }

  return { year, dryRun, codesFilter };
}

function extractTermsFromHtml(html: string): TermType[] {
  const found = new Set<TermType>();
  if (/\bSemester\s+1\b/i.test(html)) found.add("S1");
  if (/\bSemester\s+2\b/i.test(html)) found.add("S2");
  if (/\bSummer\s+Term\b/i.test(html)) found.add("Summer");
  if (/\bWinter\s+Term\b/i.test(html)) found.add("Winter");
  return Array.from(found);
}

function extractCreditsFromHtml(html: string): number | null {
  const match = html.match(/Points:\s*(\d+(?:\.\d+)?)/i);
  if (!match) return null;
  const val = Number(match[1]);
  return !Number.isNaN(val) && val > 0 ? val : null;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function syncSubject(
  course: CatalogCourse,
  year: number
): Promise<{ status: "updated" | "skipped" | "blocked"; course: CatalogCourse; reason?: string }> {
  const url = `https://handbook.unimelb.edu.au/${year}/subjects/${course.code.toLowerCase()}`;

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "UniMelb-Course-Planner-Academic-Sync/1.0 (personal study tool)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (response.status === 403 || response.status === 429) {
      return {
        status: "blocked",
        course,
        reason: `HTTP ${response.status} (site rate-limited or protected; keeping local data)`,
      };
    }

    if (!response.ok) {
      return {
        status: "skipped",
        course,
        reason: `HTTP ${response.status}`,
      };
    }

    const html = await response.text();
    const detectedTerms = extractTermsFromHtml(html);
    const detectedCredits = extractCreditsFromHtml(html);

    const updated: CatalogCourse = {
      ...course,
      ...(detectedTerms.length > 0 ? { semesters: detectedTerms } : {}),
      ...(detectedCredits !== null ? { credits: detectedCredits } : {}),
      syncedYear: year,
    };

    return { status: "updated", course: updated };
  } catch (err) {
    return {
      status: "skipped",
      course,
      reason: err instanceof Error ? err.message : "Network error",
    };
  }
}

async function main() {
  const { year, dryRun, codesFilter } = parseCliArgs(process.argv.slice(2));
  const raw = await readFile(COURSES_PATH, "utf-8");
  const catalog = JSON.parse(raw) as CatalogCourse[];

  console.log(
    `[sync:handbook] Starting ${dryRun ? "DRY RUN " : ""}sync for ${year} (${
      codesFilter ? `${codesFilter.size} selected` : `${catalog.length} total`
    } subjects)...`
  );

  let updatedCount = 0;
  let skippedCount = 0;
  let blockedCount = 0;

  const nextCatalog: CatalogCourse[] = [];

  for (const course of catalog) {
    if (codesFilter && !codesFilter.has(course.code)) {
      nextCatalog.push(course);
      continue;
    }

    const res = await syncSubject(course, year);
    nextCatalog.push(res.course);

    if (res.status === "updated") {
      updatedCount += 1;
      console.log(`  ✓ ${course.code} (${res.course.semesters.join(", ")})`);
    } else if (res.status === "blocked") {
      blockedCount += 1;
      console.warn(`  ! ${course.code}: ${res.reason}`);
      // Stop politely if site blocks requests
      console.warn(
        "[sync:handbook] Stopping early to respect site access controls. Existing catalog preserved."
      );
      const remaining = catalog.slice(nextCatalog.length);
      nextCatalog.push(...remaining);
      break;
    } else {
      skippedCount += 1;
      console.log(`  - ${course.code}: skipped (${res.reason})`);
    }

    await delay(250);
  }

  console.log(
    `[sync:handbook] Done. Updated: ${updatedCount}, Skipped: ${skippedCount}, Blocked: ${blockedCount}.`
  );

  if (!dryRun && updatedCount > 0) {
    await writeFile(
      COURSES_PATH,
      `${JSON.stringify(nextCatalog, null, 2)}\n`,
      "utf-8"
    );
    console.log(`[sync:handbook] Saved changes to ${COURSES_PATH}`);
  } else if (dryRun) {
    console.log("[sync:handbook] Dry run complete — no files modified.");
  }
}

main().catch((err) => {
  console.error("[sync:handbook] Unexpected error:", err);
  process.exit(1);
});
