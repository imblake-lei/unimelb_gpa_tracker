export type CourseCategory = "Science" | "Breadth";

export type CourseLevel = 1 | 2 | 3;

export type TermType = "S1" | "S2" | "Summer" | "Winter";

export interface Course {
  code: string;
  name: string;
  credits: number;
  level: CourseLevel;
  category: CourseCategory;
  semesters: TermType[];
  prerequisites: string[];
  isCustom?: boolean;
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
  courseCode: string;
  semesterId: string;
  score: number | null; // 0-100, or null if not entered yet
  gradeStatus: GradeStatus;
}

export interface DegreePlan {
  plannedCourses: PlannedCourse[];
  enabledOptionalSemesters: string[]; // e.g., ["Y1-Summer", "Y2-Winter"]
  allowOverload: boolean;
  customCourses: Course[];
}
