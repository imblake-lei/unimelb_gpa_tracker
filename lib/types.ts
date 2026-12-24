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
  /** True for mandatory Computing & Software Systems major core subjects. */
  isCore?: boolean;
  /** True for ungraded Pass/Fail subjects (e.g., SCIE10005) excluded from WAM calculation. */
  isPassFail?: boolean;
  syncedYear?: number;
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

export interface AssessmentItem {
  id: string;
  name: string;
  weight: number; // percentage (e.g., 50 for 50%)
  score: number | null; // 0-100 percentage, or null if not graded yet
  rawScore?: number | null; // actual marks earned (e.g., 19 out of 20)
  maxScore?: number; // full marks for this assessment (default 100)
  isHurdle?: boolean;
  hurdleThreshold?: number; // default 50%
  isFinalExam?: boolean;
}

export interface PlannedCourse {
  /** Unique instance ID (used for repeatable placeholder slots; optional for backward compatibility). */
  id?: string;
  courseCode: string;
  semesterId: string;
  score: number | null; // 0-100, or null if not entered yet
  gradeStatus: GradeStatus;
  assessments?: AssessmentItem[];
  /** Free-form personal note (e.g. "swap if MAST20006 clashes"). Trimmed & capped on save. */
  note?: string;
}

/** Per-semester qualitative workload / exam pressure marker. */
export type SemesterPressure = "light" | "moderate" | "heavy";

export function getPlannedItemKey(planned: PlannedCourse): string {
  return planned.id ?? planned.courseCode;
}

export interface DegreePlan {
  plannedCourses: PlannedCourse[];
  enabledOptionalSemesters: string[]; // e.g., ["Y1-Summer", "Y2-Winter"]
  allowOverload: boolean;
  customCourses: Course[];
  /** Subjects satisfied via prior study / high school / credit exemption (e.g. "MAST10005"). */
  waivedCourses?: string[];
  /** Specific courses whose prerequisite/co-requisite checks were manually waived. */
  waivedPrereqFor?: string[];
  /** Optional custom slot cap per semester (e.g., 1 slot for a 12.5-credit Winter term). */
  semesterSlotLimits?: Record<string, number>;
  /** Optional qualitative workload marker per semester slot id (e.g. { "Y2-S1": "heavy" }). */
  semesterPressure?: Record<string, SemesterPressure>;
}

export interface NamedDegreePlan {
  id: string;
  name: string;
  plan: DegreePlan;
}

export interface MultiPlanWorkspace {
  version: 3;
  activePlanId: string;
  plans: NamedDegreePlan[];
}
