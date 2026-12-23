import { calculateAssessmentSummary } from "./assessments";
import {
  evaluatePrerequisiteRule,
  extractPrerequisiteCodes,
  normalizePrerequisites,
  type PlannedCourseEntry,
} from "./prerequisites";
import { getSemesterById } from "./semesters";
import type { Course, PlannedCourse, SemesterSlot } from "./types";
import { calculateWamSummary } from "./wam";

export const CS_MAJOR_CORE_CODES = [
  "COMP30023",
  "SWEN30006",
  "COMP30026",
  "COMP30022",
] as const;

export const VALIDATION_RULES = {
  TOTAL_MAX_CREDITS: 300,
  STANDARD_MAX_CREDITS: 50,
  STANDARD_OVERLOAD_MAX_CREDITS: 62.5,
  INTENSIVE_MAX_CREDITS: 25,
  INTENSIVE_OVERLOAD_MAX_CREDITS: 37.5,
  LEVEL1_MAX_CREDITS: 125,
  LEVEL3_MIN_CREDITS: 75,
  LEVEL3_SCIENCE_MIN_CREDITS: 50,
  BREADTH_MIN_CREDITS: 50,
  BREADTH_MAX_CREDITS: 75,
  LEVEL1_BREADTH_MAX_CREDITS: 37.5,
} as const;

export type ValidationSeverity = "error" | "warning";

export type ValidationScope = "degree" | "semester" | "course";

export type ValidationRuleId =
  | "TOTAL_CREDITS_MAX_EXCEEDED"
  | "SEMESTER_OVERLOAD"
  | "PREREQUISITE_MISSING"
  | "PREREQUISITE_ORDER"
  | "PREREQUISITE_CREDITS"
  | "COREQUISITE_MISSING"
  | "COREQUISITE_ORDER"
  | "ANTIREQUISITE_CONFLICT"
  | "TERM_NOT_OFFERED"
  | "LEVEL1_MAX_EXCEEDED"
  | "LEVEL3_MIN_UNMET"
  | "LEVEL3_SCIENCE_MIN_UNMET"
  | "BREADTH_MIN_UNMET"
  | "BREADTH_MAX_EXCEEDED"
  | "LEVEL1_BREADTH_MAX_EXCEEDED"
  | "CS_MAJOR_CORE_UNMET";

export interface ValidationIssue {
  id: string;
  ruleId: ValidationRuleId;
  severity: ValidationSeverity;
  scope: ValidationScope;
  message: string;
  semesterId?: string;
  courseCode?: string;
  relatedCourseCodes?: string[];
}

export interface ValidationResult {
  isValid: boolean;
  errorCount: number;
  warningCount: number;
  issues: ValidationIssue[];
  degreeIssues: ValidationIssue[];
  semesterIssues: Record<string, ValidationIssue[]>;
  courseIssues: Record<string, ValidationIssue[]>;
}

export interface ValidatePlanOptions {
  allowOverload?: boolean;
  /** Course codes treated as already satisfied via prior study / high school / exemption. */
  waivedCourses?: string[];
  /** Course codes whose prerequisite / co-requisite checks are manually waived. */
  waivedPrereqFor?: string[];
  locale?: "en" | "zh";
}

export interface SemesterCreditLimits {
  standardMax: number;
  overloadMax: number;
  activeMax: number;
}

export interface CourseDependencyChain {
  courseCode: string;
  directPrerequisites: string[];
  allPrerequisites: string[];
  directUnlocks: string[];
  allUnlocks: string[];
  corequisites: string[];
  antirequisites: string[];
}

export function getSemesterCreditLimits(
  semester: SemesterSlot,
  allowOverload = false
): SemesterCreditLimits {
  const isIntensive = semester.term === "Summer" || semester.term === "Winter";
  const standardMax = isIntensive
    ? VALIDATION_RULES.INTENSIVE_MAX_CREDITS
    : VALIDATION_RULES.STANDARD_MAX_CREDITS;
  const overloadMax = isIntensive
    ? VALIDATION_RULES.INTENSIVE_OVERLOAD_MAX_CREDITS
    : VALIDATION_RULES.STANDARD_OVERLOAD_MAX_CREDITS;

  return {
    standardMax,
    overloadMax,
    activeMax: allowOverload ? overloadMax : standardMax,
  };
}

export function validateDegreePlan(
  plannedCourses: PlannedCourse[],
  courseCatalog: Course[],
  options: ValidatePlanOptions = {}
): ValidationResult {
  const allowOverload = options.allowOverload ?? false;
  const isZh = options.locale === "zh";
  const waivedCourseSet = new Set(options.waivedCourses ?? []);
  const waivedPrereqForSet = new Set(options.waivedPrereqFor ?? []);
  const courseMap = new Map<string, Course>();
  for (const course of courseCatalog) {
    courseMap.set(course.code, course);
  }

  const issues: ValidationIssue[] = [];
  const degreeIssues: ValidationIssue[] = [];
  const semesterIssues: Record<string, ValidationIssue[]> = {};
  const courseIssues: Record<string, ValidationIssue[]> = {};

  const addIssue = (issue: ValidationIssue) => {
    issues.push(issue);
    if (issue.scope === "degree") {
      degreeIssues.push(issue);
    } else if (issue.scope === "semester" && issue.semesterId) {
      if (!semesterIssues[issue.semesterId]) {
        semesterIssues[issue.semesterId] = [];
      }
      semesterIssues[issue.semesterId].push(issue);
    } else if (issue.scope === "course" && issue.courseCode) {
      if (!courseIssues[issue.courseCode]) {
        courseIssues[issue.courseCode] = [];
      }
      courseIssues[issue.courseCode].push(issue);
    }
  };

  if (plannedCourses.length === 0) {
    return {
      isValid: true,
      errorCount: 0,
      warningCount: 0,
      issues,
      degreeIssues,
      semesterIssues,
      courseIssues,
    };
  }

  // Index planned courses by code -> PlannedCourseEntry, and sum credits per semester
  const plannedByCode = new Map<string, PlannedCourseEntry>();
  const allPlanned: PlannedCourseEntry[] = [];
  const creditsBySemester = new Map<string, number>();

  for (const planned of plannedCourses) {
    const course = courseMap.get(planned.courseCode);
    const semester = getSemesterById(planned.semesterId);
    if (!course || !semester) continue;

    const assessmentTechnicalFail =
      planned.assessments && planned.assessments.length > 0
        ? calculateAssessmentSummary(planned.assessments).isTechnicalFail
        : false;
    const isFailed =
      assessmentTechnicalFail ||
      (planned.score !== null &&
        typeof planned.score === "number" &&
        !Number.isNaN(planned.score) &&
        planned.score < 50);

    const entry: PlannedCourseEntry = { course, semester, failed: isFailed };
    plannedByCode.set(course.code, entry);
    allPlanned.push(entry);
    creditsBySemester.set(
      semester.id,
      (creditsBySemester.get(semester.id) ?? 0) + course.credits
    );
  }

  // Build symmetric anti-requisite lookup so conflicts are caught even if declared on one side
  const antireqMap = new Map<string, Set<string>>();
  const linkAntireq = (a: string, b: string) => {
    if (a === b) return;
    if (!antireqMap.has(a)) antireqMap.set(a, new Set());
    antireqMap.get(a)!.add(b);
  };
  for (const course of courseCatalog) {
    for (const antiCode of course.antirequisites ?? []) {
      linkAntireq(course.code, antiCode);
      linkAntireq(antiCode, course.code);
    }
  }

  // Rule 1: Semester Credit Overload
  for (const [semesterId, totalCredits] of creditsBySemester.entries()) {
    const semester = getSemesterById(semesterId);
    if (!semester) continue;

    const { standardMax, overloadMax } = getSemesterCreditLimits(
      semester,
      allowOverload
    );

    if (!allowOverload && totalCredits > standardMax) {
      addIssue({
        id: `overload:${semesterId}`,
        ruleId: "SEMESTER_OVERLOAD",
        severity: "error",
        scope: "semester",
        semesterId,
        message: isZh
          ? `${semester.id} 已排 ${totalCredits} 学分（标准上限 ${standardMax}），请在右上角开启 Overload（最高 ${overloadMax}）或移走一门课。`
          : `${semester.label} has ${totalCredits} credits (standard limit is ${standardMax}). Enable Allow Overload (up to ${overloadMax}) or move a course.`,
      });
    } else if (allowOverload && totalCredits > overloadMax) {
      addIssue({
        id: `overload:${semesterId}`,
        ruleId: "SEMESTER_OVERLOAD",
        severity: "error",
        scope: "semester",
        semesterId,
        message: isZh
          ? `${semester.id} 已排 ${totalCredits} 学分，超出墨大 Overload 上限（${overloadMax} 学分）。`
          : `${semester.label} has ${totalCredits} credits, exceeding the UniMelb overload maximum of ${overloadMax}.`,
      });
    } else if (allowOverload && totalCredits > standardMax) {
      addIssue({
        id: `overload:${semesterId}`,
        ruleId: "SEMESTER_OVERLOAD",
        severity: "warning",
        scope: "semester",
        semesterId,
        message: isZh
          ? `已超修 Overload（${totalCredits} / ${overloadMax} 学分，标准上限 ${standardMax}，需学院审批）。`
          : `Overloading active (${totalCredits} / ${overloadMax} credits; standard limit is ${standardMax}, UniMelb approval required).`,
      });
    }
  }

  // Rule 2: Prerequisites (AST), Co-requisites, Anti-requisites & Rule 3: Term Offering Check
  for (const planned of plannedCourses) {
    const course = courseMap.get(planned.courseCode);
    const semester = getSemesterById(planned.semesterId);
    if (!course || !semester) continue;

    // Rule 2a: Prerequisite AST evaluation (supports string[], allOf, anyOf, minCredits)
    const isCoursePrereqWaived = waivedPrereqForSet.has(course.code);
    const prereqRule = isCoursePrereqWaived
      ? null
      : normalizePrerequisites(course.prerequisites);
    if (prereqRule) {
      const evalResult = evaluatePrerequisiteRule(prereqRule, {
        targetSemester: semester,
        plannedByCode,
        allPlanned,
        waivedCodes: waivedCourseSet,
        locale: options.locale,
      });

      evalResult.failures.forEach((failure, idx) => {
        const ruleId: ValidationRuleId =
          failure.kind === "order"
            ? "PREREQUISITE_ORDER"
            : failure.kind === "credits"
              ? "PREREQUISITE_CREDITS"
              : "PREREQUISITE_MISSING";

        addIssue({
          id: `prereq-${failure.kind}:${course.code}:${idx}:${failure.relatedCourseCodes.join(",")}`,
          ruleId,
          severity: "error",
          scope: "course",
          courseCode: course.code,
          semesterId: semester.id,
          relatedCourseCodes: failure.relatedCourseCodes,
          message: failure.message,
        });
      });
    }

    // Rule 2b: Co-requisites (same or earlier semester allowed)
    if (!isCoursePrereqWaived) {
      for (const coreqCode of course.corequisites ?? []) {
        if (waivedCourseSet.has(coreqCode)) continue;
        const coreqEntry = plannedByCode.get(coreqCode);
        if (!coreqEntry || coreqEntry.failed) {
          addIssue({
            id: `coreq-missing:${course.code}:${coreqCode}`,
            ruleId: "COREQUISITE_MISSING",
            severity: "error",
            scope: "course",
            courseCode: course.code,
            semesterId: semester.id,
            relatedCourseCodes: [coreqCode],
            message: isZh
              ? `缺少同修课 ${coreqCode}（需在 ${semester.id} 或更早学期修读）。`
              : `Missing co-requisite ${coreqCode} (must be taken in ${semester.label} or an earlier semester).`,
          });
        } else if (coreqEntry.semester.order > semester.order) {
          addIssue({
            id: `coreq-order:${course.code}:${coreqCode}`,
            ruleId: "COREQUISITE_ORDER",
            severity: "error",
            scope: "course",
            courseCode: course.code,
            semesterId: semester.id,
            relatedCourseCodes: [coreqCode],
            message: isZh
              ? `同修课 ${coreqCode} 排在 ${coreqEntry.semester.id}，需在 ${semester.id} 或更早修读。`
              : `Co-requisite ${coreqCode} is in ${coreqEntry.semester.label}; it must be taken in ${semester.label} or earlier.`,
          });
        }
      }
    }

    // Rule 2c: Anti-requisites (Non-allowed subjects)
    for (const antiCode of antireqMap.get(course.code) ?? []) {
      if (plannedByCode.has(antiCode)) {
        addIssue({
          id: `antireq:${course.code}:${antiCode}`,
          ruleId: "ANTIREQUISITE_CONFLICT",
          severity: "error",
          scope: "course",
          courseCode: course.code,
          semesterId: semester.id,
          relatedCourseCodes: [antiCode],
          message: isZh
            ? `与 ${antiCode} 互斥（两门课不可同时计入学分）。`
            : `Conflicts with ${antiCode} (non-allowed / anti-requisite subject cannot both be credited).`,
        });
      }
    }

    // Rule 3: Term Offering Check
    if (
      course.semesters.length > 0 &&
      !course.semesters.includes(semester.term)
    ) {
      addIssue({
        id: `term:${course.code}:${semester.id}`,
        ruleId: "TERM_NOT_OFFERED",
        severity: "warning",
        scope: "course",
        courseCode: course.code,
        semesterId: semester.id,
        message: isZh
          ? `${course.code} 通常不在 ${semester.term} 开课（常规开课：${course.semesters.join(", ")}）。`
          : `${course.code} is not typically offered in ${semester.term} (usually offered in ${course.semesters.join(", ")}).`,
      });
    }
  }

  // Rule 4 & Rule 5: Degree-level credit thresholds
  const { credits } = calculateWamSummary(plannedCourses, courseCatalog);

  // Rule 4a: Total Degree Credit Cap (UniMelb BSc max 300 credits)
  if (credits.total > VALIDATION_RULES.TOTAL_MAX_CREDITS) {
    addIssue({
      id: "degree:total-max",
      ruleId: "TOTAL_CREDITS_MAX_EXCEEDED",
      severity: "error",
      scope: "degree",
      message: isZh
        ? `总学分（${credits.total}）超出 BSc ${VALIDATION_RULES.TOTAL_MAX_CREDITS} 学分上限。`
        : `Total degree credits (${credits.total}) exceed the UniMelb BSc ${VALIDATION_RULES.TOTAL_MAX_CREDITS}-credit maximum.`,
    });
  }

  // Rule 4: Level Credit Thresholds
  if (credits.level1 > VALIDATION_RULES.LEVEL1_MAX_CREDITS) {
    addIssue({
      id: "degree:level1-max",
      ruleId: "LEVEL1_MAX_EXCEEDED",
      severity: "error",
      scope: "degree",
      message: isZh
        ? `Level 1 学分（${credits.level1}）超出 ${VALIDATION_RULES.LEVEL1_MAX_CREDITS} 学分上限。`
        : `Level 1 total (${credits.level1} credits) exceeds the ${VALIDATION_RULES.LEVEL1_MAX_CREDITS}-credit maximum.`,
    });
  }

  if (credits.level3 < VALIDATION_RULES.LEVEL3_MIN_CREDITS) {
    addIssue({
      id: "degree:level3-min",
      ruleId: "LEVEL3_MIN_UNMET",
      severity: "warning",
      scope: "degree",
      message: isZh
        ? `Level 3 总学分（${credits.level3} / ${VALIDATION_RULES.LEVEL3_MIN_CREDITS}）尚未达标。`
        : `Level 3 total (${credits.level3} / ${VALIDATION_RULES.LEVEL3_MIN_CREDITS} credits) has not yet reached the graduation minimum.`,
    });
  }

  if (credits.level3Science < VALIDATION_RULES.LEVEL3_SCIENCE_MIN_CREDITS) {
    addIssue({
      id: "degree:level3-science-min",
      ruleId: "LEVEL3_SCIENCE_MIN_UNMET",
      severity: "warning",
      scope: "degree",
      message: isZh
        ? `Level 3 Science 学分（${credits.level3Science} / ${VALIDATION_RULES.LEVEL3_SCIENCE_MIN_CREDITS}）未满 50 分。`
        : `Level 3 Science total (${credits.level3Science} / ${VALIDATION_RULES.LEVEL3_SCIENCE_MIN_CREDITS} credits) has not yet reached the 50-credit minimum.`,
    });
  }

  // Rule 5: Breadth Quota
  if (credits.breadth > VALIDATION_RULES.BREADTH_MAX_CREDITS) {
    addIssue({
      id: "degree:breadth-max",
      ruleId: "BREADTH_MAX_EXCEEDED",
      severity: "error",
      scope: "degree",
      message: isZh
        ? `Breadth 总学分（${credits.breadth}）超出 ${VALIDATION_RULES.BREADTH_MAX_CREDITS} 学分上限。`
        : `Breadth total (${credits.breadth} credits) exceeds the ${VALIDATION_RULES.BREADTH_MAX_CREDITS}-credit maximum.`,
    });
  } else if (credits.breadth < VALIDATION_RULES.BREADTH_MIN_CREDITS) {
    addIssue({
      id: "degree:breadth-min",
      ruleId: "BREADTH_MIN_UNMET",
      severity: "warning",
      scope: "degree",
      message: isZh
        ? `Breadth 总学分（${credits.breadth} / ${VALIDATION_RULES.BREADTH_MIN_CREDITS}）低于 50–75 学分要求。`
        : `Breadth total (${credits.breadth} / ${VALIDATION_RULES.BREADTH_MIN_CREDITS} credits) is below the 50–75 credit requirement.`,
    });
  }

  if (credits.level1Breadth > VALIDATION_RULES.LEVEL1_BREADTH_MAX_CREDITS) {
    addIssue({
      id: "degree:level1-breadth-max",
      ruleId: "LEVEL1_BREADTH_MAX_EXCEEDED",
      severity: "error",
      scope: "degree",
      message: isZh
        ? `Level 1 Breadth 学分（${credits.level1Breadth}）超出 ${VALIDATION_RULES.LEVEL1_BREADTH_MAX_CREDITS} 上限。`
        : `Level 1 Breadth (${credits.level1Breadth} credits) exceeds the ${VALIDATION_RULES.LEVEL1_BREADTH_MAX_CREDITS}-credit maximum.`,
    });
  }

  // Rule 6: CS Major Mandatory Level 3 Core Subjects (Computing & Software Systems)
  const coreCodes = courseCatalog.filter((c) => c.isCore).map((c) => c.code);
  if (coreCodes.length > 0) {
    const missingCoreCodes = coreCodes.filter(
      (code) => !plannedByCode.has(code) && !waivedCourseSet.has(code)
    );
    if (missingCoreCodes.length > 0) {
      addIssue({
        id: "degree:cs-major-core",
        ruleId: "CS_MAJOR_CORE_UNMET",
        severity: "warning",
        scope: "degree",
        relatedCourseCodes: missingCoreCodes,
        message: isZh
          ? `CS Core 必修（${coreCodes.length - missingCoreCodes.length}/${coreCodes.length}）：还差 ${missingCoreCodes.join(", ")}。`
          : `CS Major Core (${coreCodes.length - missingCoreCodes.length}/${coreCodes.length}): still missing ${missingCoreCodes.join(", ")}.`,
      });
    }
  }

  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;

  return {
    isValid: errorCount === 0,
    errorCount,
    warningCount,
    issues,
    degreeIssues,
    semesterIssues,
    courseIssues,
  };
}

/**
 * Computes direct and transitive prerequisite (upstream) and unlock (downstream)
 * course codes for a selected course. Cycle-safe via visited sets.
 */
export function getCourseDependencyChain(
  courseCode: string,
  courseCatalog: Course[]
): CourseDependencyChain {
  const courseMap = new Map<string, Course>();
  const unlocksMap = new Map<string, Set<string>>();
  const antireqMap = new Map<string, Set<string>>();

  const getDirectDeps = (course: Course): string[] => {
    const deps = new Set<string>(extractPrerequisiteCodes(course.prerequisites));
    for (const coreq of course.corequisites ?? []) {
      deps.add(coreq);
    }
    return Array.from(deps);
  };

  for (const course of courseCatalog) {
    courseMap.set(course.code, course);
    for (const dep of getDirectDeps(course)) {
      if (!unlocksMap.has(dep)) unlocksMap.set(dep, new Set());
      unlocksMap.get(dep)!.add(course.code);
    }
    for (const anti of course.antirequisites ?? []) {
      if (anti === course.code) continue;
      if (!antireqMap.has(course.code)) antireqMap.set(course.code, new Set());
      antireqMap.get(course.code)!.add(anti);
      if (!antireqMap.has(anti)) antireqMap.set(anti, new Set());
      antireqMap.get(anti)!.add(course.code);
    }
  }

  const target = courseMap.get(courseCode);
  const directPrerequisites = target ? getDirectDeps(target) : [];
  const directUnlocks = Array.from(unlocksMap.get(courseCode) ?? []);
  const corequisites = target?.corequisites ? [...target.corequisites] : [];
  const antirequisites = Array.from(antireqMap.get(courseCode) ?? []);

  // BFS upstream for all transitive prerequisites
  const allPrereqSet = new Set<string>();
  const prereqQueue = [...directPrerequisites];
  while (prereqQueue.length > 0) {
    const current = prereqQueue.shift()!;
    if (current === courseCode || allPrereqSet.has(current)) continue;
    allPrereqSet.add(current);
    const node = courseMap.get(current);
    if (node) {
      for (const nextPrereq of getDirectDeps(node)) {
        if (!allPrereqSet.has(nextPrereq)) {
          prereqQueue.push(nextPrereq);
        }
      }
    }
  }

  // BFS downstream for all transitive unlocks
  const allUnlockSet = new Set<string>();
  const unlockQueue = [...directUnlocks];
  while (unlockQueue.length > 0) {
    const current = unlockQueue.shift()!;
    if (current === courseCode || allUnlockSet.has(current)) continue;
    allUnlockSet.add(current);
    for (const nextUnlock of unlocksMap.get(current) ?? []) {
      if (!allUnlockSet.has(nextUnlock)) {
        unlockQueue.push(nextUnlock);
      }
    }
  }

  return {
    courseCode,
    directPrerequisites,
    allPrerequisites: Array.from(allPrereqSet),
    directUnlocks,
    allUnlocks: Array.from(allUnlockSet),
    corequisites,
    antirequisites,
  };
}
