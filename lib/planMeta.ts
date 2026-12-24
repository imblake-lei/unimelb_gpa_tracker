import type { SemesterPressure } from "./types";

export const SEMESTER_PRESSURE_VALUES: SemesterPressure[] = [
  "light",
  "moderate",
  "heavy",
];

export const NOTE_MAX_LENGTH = 280;

export function isSemesterPressure(value: unknown): value is SemesterPressure {
  return (
    value === "light" || value === "moderate" || value === "heavy"
  );
}

/**
 * Cycles through the pressure markers: unset → light → moderate → heavy → unset.
 */
export function nextSemesterPressure(
  current: SemesterPressure | undefined
): SemesterPressure | undefined {
  switch (current) {
    case undefined:
      return "light";
    case "light":
      return "moderate";
    case "moderate":
      return "heavy";
    case "heavy":
      return undefined;
  }
}

/**
 * Trims a raw note and caps its length. Blank notes collapse to `undefined`
 * so persistence never stores empty strings.
 */
export function normalizeNote(raw: string | null | undefined): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return undefined;
  return trimmed.slice(0, NOTE_MAX_LENGTH);
}

/** Sanitizes an untrusted pressure map, dropping unknown keys and values. */
export function sanitizeSemesterPressure(
  raw: unknown
): Record<string, SemesterPressure> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const cleaned: Record<string, SemesterPressure> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof key !== "string" || key.trim().length === 0) continue;
    if (!isSemesterPressure(value)) continue;
    cleaned[key] = value;
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}
