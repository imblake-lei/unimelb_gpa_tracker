import { isValidCoursePrerequisites } from "./prerequisites";
import { normalizeNote, sanitizeSemesterPressure } from "./planMeta";
import type {
  AssessmentItem,
  Course,
  DegreePlan,
  MultiPlanWorkspace,
  NamedDegreePlan,
  PlannedCourse,
} from "./types";

export const STORAGE_KEY = "unimelb-bsc-planner-v2";
export const WORKSPACE_STORAGE_KEY = "unimelb-bsc-workspace-v3";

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
  const validRawScore =
    obj.rawScore === undefined ||
    obj.rawScore === null ||
    (typeof obj.rawScore === "number" &&
      !Number.isNaN(obj.rawScore) &&
      obj.rawScore >= 0);
  const validMaxScore =
    obj.maxScore === undefined ||
    (typeof obj.maxScore === "number" &&
      !Number.isNaN(obj.maxScore) &&
      obj.maxScore > 0);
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
    validRawScore &&
    validMaxScore &&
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

  const validNote = obj.note === undefined || typeof obj.note === "string";

  return (
    validId &&
    typeof obj.courseCode === "string" &&
    obj.courseCode.trim().length > 0 &&
    typeof obj.semesterId === "string" &&
    obj.semesterId.trim().length > 0 &&
    validScore &&
    (obj.gradeStatus === "actual" || obj.gradeStatus === "expected") &&
    validAssessments &&
    validNote
  );
}

/**
 * Drops blank / whitespace-only personal notes so storage stays tidy while
 * preserving legitimate legacy records untouched.
 */
function normalizePlannedCourse(item: PlannedCourse): PlannedCourse {
  if (item.note === undefined) return item;
  const note = normalizeNote(item.note);
  if (note === item.note) return item;
  const next: PlannedCourse = { ...item, note };
  if (note === undefined) delete next.note;
  return next;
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

  const plannedCourses = obj.plannedCourses
    .filter(isValidPlannedCourse)
    .map(normalizePlannedCourse);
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

  let semesterSlotLimits: Record<string, number> | undefined;
  if (obj.semesterSlotLimits && typeof obj.semesterSlotLimits === "object") {
    const cleaned: Record<string, number> = {};
    for (const [key, val] of Object.entries(
      obj.semesterSlotLimits as Record<string, unknown>
    )) {
      if (
        typeof val === "number" &&
        Number.isInteger(val) &&
        val >= 0 &&
        val <= 6
      ) {
        cleaned[key] = val;
      }
    }
    if (Object.keys(cleaned).length > 0) {
      semesterSlotLimits = cleaned;
    }
  }

  const semesterPressure = sanitizeSemesterPressure(obj.semesterPressure);

  return {
    plannedCourses,
    enabledOptionalSemesters,
    allowOverload,
    customCourses,
    waivedCourses,
    waivedPrereqFor,
    ...(semesterSlotLimits ? { semesterSlotLimits } : {}),
    ...(semesterPressure ? { semesterPressure } : {}),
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

export function createDefaultWorkspace(
  initialPlan: DegreePlan = EMPTY_DEGREE_PLAN
): MultiPlanWorkspace {
  return {
    version: 3,
    activePlanId: "plan-1",
    plans: [
      {
        id: "plan-1",
        name: "Main Plan",
        plan: { ...initialPlan },
      },
    ],
  };
}

/**
 * Parses either a V3 MultiPlanWorkspace payload or a legacy V2 single DegreePlan payload.
 */
export function parseWorkspace(raw: unknown): MultiPlanWorkspace | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  if (obj.version === 3 && Array.isArray(obj.plans)) {
    const validPlans: NamedDegreePlan[] = [];
    for (const item of obj.plans) {
      if (!item || typeof item !== "object") continue;
      const p = item as Record<string, unknown>;
      const parsedPlan = parseDegreePlan(p.plan);
      if (
        typeof p.id === "string" &&
        p.id.trim().length > 0 &&
        typeof p.name === "string" &&
        p.name.trim().length > 0 &&
        parsedPlan
      ) {
        validPlans.push({
          id: p.id,
          name: p.name.trim(),
          plan: parsedPlan,
        });
      }
    }
    if (validPlans.length === 0) return null;
    const activePlanId =
      typeof obj.activePlanId === "string" &&
      validPlans.some((p) => p.id === obj.activePlanId)
        ? obj.activePlanId
        : validPlans[0].id;
    return {
      version: 3,
      activePlanId,
      plans: validPlans,
    };
  }

  // Backward-compatible fallback: single V2 DegreePlan
  const single = parseDegreePlan(raw);
  if (single) {
    return createDefaultWorkspace(single);
  }
  return null;
}

export function loadWorkspaceFromStorage(): MultiPlanWorkspace | null {
  if (typeof window === "undefined") return null;
  try {
    const v3Raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (v3Raw) {
      const parsed = parseWorkspace(JSON.parse(v3Raw));
      if (parsed) return parsed;
    }
    // Auto-migrate from V2 single plan if present
    const legacy = loadDegreePlanFromStorage();
    if (legacy) {
      return createDefaultWorkspace(legacy);
    }
    return null;
  } catch {
    return null;
  }
}

export function saveWorkspaceToStorage(workspace: MultiPlanWorkspace): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      WORKSPACE_STORAGE_KEY,
      JSON.stringify(workspace)
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
