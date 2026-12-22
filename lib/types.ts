export type CourseCategory = "Science" | "Breadth";

export type CourseLevel = 1 | 2 | 3;

export type TermType = "S1" | "S2" | "Summer" | "Winter";

export type PrerequisiteRule =
  | { type: "course"; code: string }
  | { type: "allOf"; rules: PrerequisiteRule[] }
  | { type: "anyOf"; rules: PrerequisiteRule[] }
  | {
      type: "minCredits";
      credits: number;
      level?: CourseLevel;
      category?: CourseCategory;
    };

/**
 * Backward-compatible prerequisite definition:
 * - string[]: legacy shorthand meaning ALL listed courses are required.
 * - PrerequisiteRule: recursive Boolean AST supporting allOf, anyOf, and minCredits.
 */
export type CoursePrerequisites = string[] | PrerequisiteRule;

export interface Course {
  code: string;
  name: string;
  credits: number;
  level: CourseLevel;
  category: CourseCategory;
  semesters: TermType[];
  prerequisites: CoursePrerequisites;
  corequisites?: string[];
  antirequisites?: string[];
  isCustom?: boolean;
  isPlaceholder?: boolean;
}

export interface SemesterSlot {
  id: string; // e.g., "Y1-S1", "Y1-Summer", "Y2-S1"
  label: string; // e.g., "Year 1 · Sem 1"
  year: 1 | 2 | 3;
  term: TermType;
  order: number; // chronological index for prerequisite ordering
  isOptional?: boolean; // true for Summer / Winter terms
}

export type GradeStatus = "actual" | "expected";

export interface PlannedCourse {
  /** Unique instance ID (used for repeatable placeholder slots; optional for backward compatibility). */
  id?: string;
  courseCode: string;
  semesterId: string;
  score: number | null; // 0-100, or null if not entered yet
  gradeStatus: GradeStatus;
}

export function getPlannedItemKey(planned: PlannedCourse): string {
  return planned.id ?? planned.courseCode;
}

export interface DegreePlan {
  plannedCourses: PlannedCourse[];
  enabledOptionalSemesters: string[]; // e.g., ["Y1-Summer", "Y2-Winter"]
  allowOverload: boolean;
  customCourses: Course[];
}
