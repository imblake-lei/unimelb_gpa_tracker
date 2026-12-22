import type { SemesterSlot } from "./types";

export const ALL_SEMESTERS: SemesterSlot[] = [
  { id: "Y1-S1", label: "Year 1 · Sem 1", year: 1, term: "S1", order: 1 },
  { id: "Y1-Winter", label: "Year 1 · Winter", year: 1, term: "Winter", order: 2, isOptional: true },
  { id: "Y1-S2", label: "Year 1 · Sem 2", year: 1, term: "S2", order: 3 },
  { id: "Y1-Summer", label: "Year 1 · Summer", year: 1, term: "Summer", order: 4, isOptional: true },

  { id: "Y2-S1", label: "Year 2 · Sem 1", year: 2, term: "S1", order: 5 },
  { id: "Y2-Winter", label: "Year 2 · Winter", year: 2, term: "Winter", order: 6, isOptional: true },
  { id: "Y2-S2", label: "Year 2 · Sem 2", year: 2, term: "S2", order: 7 },
  { id: "Y2-Summer", label: "Year 2 · Summer", year: 2, term: "Summer", order: 8, isOptional: true },

  { id: "Y3-S1", label: "Year 3 · Sem 1", year: 3, term: "S1", order: 9 },
  { id: "Y3-Winter", label: "Year 3 · Winter", year: 3, term: "Winter", order: 10, isOptional: true },
  { id: "Y3-S2", label: "Year 3 · Sem 2", year: 3, term: "S2", order: 11 },
  { id: "Y3-Summer", label: "Year 3 · Summer", year: 3, term: "Summer", order: 12, isOptional: true },
];

export const STANDARD_SEMESTERS: SemesterSlot[] = ALL_SEMESTERS.filter(
  (s) => !s.isOptional
);

export const OPTIONAL_SEMESTERS: SemesterSlot[] = ALL_SEMESTERS.filter(
  (s) => s.isOptional
);

export function getVisibleSemesters(enabledOptionalIds: string[]): SemesterSlot[] {
  const enabledSet = new Set(enabledOptionalIds);
  return ALL_SEMESTERS.filter(
    (s) => !s.isOptional || enabledSet.has(s.id)
  );
}

export function getSemesterById(semesterId: string): SemesterSlot | undefined {
  return ALL_SEMESTERS.find((s) => s.id === semesterId);
}
