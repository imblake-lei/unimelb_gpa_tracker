import type { SemesterSlot } from "./types";

export const ALL_SEMESTERS: SemesterSlot[] = [
  { id: "Y1-Summer", label: "Year 1 · Summer", year: 1, term: "Summer", order: 1, isOptional: true },
  { id: "Y1-S1", label: "Year 1 · Sem 1", year: 1, term: "S1", order: 2 },
  { id: "Y1-Winter", label: "Year 1 · Winter", year: 1, term: "Winter", order: 3, isOptional: true },
  { id: "Y1-S2", label: "Year 1 · Sem 2", year: 1, term: "S2", order: 4 },

  { id: "Y2-Summer", label: "Year 2 · Summer", year: 2, term: "Summer", order: 5, isOptional: true },
  { id: "Y2-S1", label: "Year 2 · Sem 1", year: 2, term: "S1", order: 6 },
  { id: "Y2-Winter", label: "Year 2 · Winter", year: 2, term: "Winter", order: 7, isOptional: true },
  { id: "Y2-S2", label: "Year 2 · Sem 2", year: 2, term: "S2", order: 8 },

  { id: "Y3-Summer", label: "Year 3 · Summer", year: 3, term: "Summer", order: 9, isOptional: true },
  { id: "Y3-S1", label: "Year 3 · Sem 1", year: 3, term: "S1", order: 10 },
  { id: "Y3-Winter", label: "Year 3 · Winter", year: 3, term: "Winter", order: 11, isOptional: true },
  { id: "Y3-S2", label: "Year 3 · Sem 2", year: 3, term: "S2", order: 12 },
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
