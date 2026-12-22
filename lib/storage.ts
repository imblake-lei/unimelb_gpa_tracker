import { isValidCoursePrerequisites } from "./prerequisites";
import type { AssessmentItem, Course, DegreePlan, PlannedCourse } from "./types";

export const STORAGE_KEY = "unimelb-bsc-planner-v2";

export const EMPTY_DEGREE_PLAN: DegreePlan = {
  plannedCourses: [],
  enabledOptionalSemesters: [],
  allowOverload: false,
  customCourses: [],
  waivedCourses: [],
  waivedPrereqFor: [],
};

function isValidAssessmentItem(item: unknown): item is AssessmentItem {
  if (!item || typeof item !== "object") return false;
  const obj = item as Record<string, unknown>;
  const validScore =
    obj.score === null ||
    (typeof obj.score === "number" &&
      !Number.isNaN(obj.score) &&
      obj.score >= 0 &&
      obj.score <= 100);
  const validThreshold =
    obj.hurdleThreshold === undefined ||
    (typeof obj.hurdleThreshold === "number" &&
      !Number.isNaN(obj.hurdleThreshold) &&
      obj.hurdleThreshold >= 0 &&
      obj.hurdleThreshold <= 100);

  return (
    typeof obj.id === "string" &&
    obj.id.trim().length > 0 &&
    typeof obj.name === "string" &&
    typeof obj.weight === "number" &&
    !Number.isNaN(obj.weight) &&
    obj.weight >= 0 &&
    obj.weight <= 100 &&
    validScore &&
    validThreshold
  );
}

function isValidPlannedCourse(item: unknown): item is PlannedCourse {
  if (!item || typeof item !== "object") return false;
  const obj = item as Record<string, unknown>;
  const validId =
    obj.id === undefined ||
    (typeof obj.id === "string" && obj.id.trim().length > 0);
  const validScore =
    obj.score === null ||
    (typeof obj.score === "number" &&
      !Number.isNaN(obj.score) &&
      obj.score >= 0 &&
      obj.score <= 100);

  const validAssessments =
    obj.assessments === undefined ||
    (Array.isArray(obj.assessments) &&
      obj.assessments.every(isValidAssessmentItem));

  return (
    validId &&
    typeof obj.courseCode === "string" &&
    obj.courseCode.trim().length > 0 &&
    typeof obj.semesterId === "string" &&
    obj.semesterId.trim().length > 0 &&
    validScore &&
    (obj.gradeStatus === "actual" || obj.gradeStatus === "expected") &&
    validAssessments
  );
}

function isValidCustomCourse(item: unknown): item is Course {
  if (!item || typeof item !== "object") return false;
  const obj = item as Record<string, unknown>;
  const validCoreqs =
    obj.corequisites === undefined ||
    (Array.isArray(obj.corequisites) &&
      obj.corequisites.every((c) => typeof c === "string"));
  const validAntireqs =
    obj.antirequisites === undefined ||
    (Array.isArray(obj.antirequisites) &&
      obj.antirequisites.every((c) => typeof c === "string"));

  return (
    typeof obj.code === "string" &&
    obj.code.trim().length > 0 &&
    typeof obj.name === "string" &&
    obj.name.trim().length > 0 &&
    typeof obj.credits === "number" &&
    obj.credits > 0 &&
    (obj.level === 1 || obj.level === 2 || obj.level === 3) &&
    (obj.category === "Science" || obj.category === "Breadth") &&
    Array.isArray(obj.semesters) &&
    isValidCoursePrerequisites(obj.prerequisites) &&
    validCoreqs &&
    validAntireqs
  );
}

/**
 * Validates and normalizes an untrusted JSON object into a safe DegreePlan.
 * Returns null if the structure is not a valid plan payload.
 */
export function parseDegreePlan(raw: unknown): DegreePlan | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  if (!Array.isArray(obj.plannedCourses)) return null;

  const plannedCourses = obj.plannedCourses.filter(isValidPlannedCourse);
  const enabledOptionalSemesters = Array.isArray(obj.enabledOptionalSemesters)
    ? obj.enabledOptionalSemesters.filter(
        (id): id is string => typeof id === "string"
      )
    : [];
  const allowOverload = Boolean(obj.allowOverload);
  const customCourses = Array.isArray(obj.customCourses)
    ? obj.customCourses
        .filter(isValidCustomCourse)
        .map((c) => ({ ...c, isCustom: true }))
    : [];

  const waivedCourses = Array.isArray(obj.waivedCourses)
    ? Array.from(
        new Set(
          obj.waivedCourses.filter(
            (id): id is string => typeof id === "string" && id.trim().length > 0
          )
        )
      )
    : [];
  const waivedPrereqFor = Array.isArray(obj.waivedPrereqFor)
    ? Array.from(
        new Set(
          obj.waivedPrereqFor.filter(
            (id): id is string => typeof id === "string" && id.trim().length > 0
          )
        )
      )
    : [];

  return {
    plannedCourses,
    enabledOptionalSemesters,
    allowOverload,
    customCourses,
    waivedCourses,
    waivedPrereqFor,
  };
}

export function loadDegreePlanFromStorage(): DegreePlan | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return parseDegreePlan(parsed);
  } catch {
    return null;
  }
}

export function saveDegreePlanToStorage(plan: DegreePlan): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
