import type {
  Course,
  CoursePrerequisites,
  PrerequisiteRule,
  SemesterSlot,
} from "./types";

export interface PlannedCourseEntry {
  course: Course;
  semester: SemesterSlot;
  /** True when the course is explicitly graded below 50 or failed a Hurdle (NH). */
  failed?: boolean;
}

export interface PrerequisiteEvalContext {
  targetSemester: SemesterSlot;
  plannedByCode: Map<string, PlannedCourseEntry>;
  allPlanned: PlannedCourseEntry[];
  /** Course codes treated as already satisfied (e.g., high school / prior study / exemption). */
  waivedCodes?: Set<string>;
  locale?: "en" | "zh";
}

export interface PrerequisiteFailure {
  kind: "missing" | "order" | "credits";
  rule: PrerequisiteRule;
  relatedCourseCodes: string[];
  message: string;
}

export interface PrerequisiteEvalResult {
  satisfied: boolean;
  failures: PrerequisiteFailure[];
}

/**
 * Normalizes legacy string[] prerequisites or AST PrerequisiteRule into a
 * single PrerequisiteRule (or null if there are no prerequisites).
 */
export function normalizePrerequisites(
  prereqs: CoursePrerequisites | null | undefined
): PrerequisiteRule | null {
  if (!prereqs) return null;

  if (Array.isArray(prereqs)) {
    const cleaned = prereqs
      .map((c) => c.trim())
      .filter((c) => c.length > 0);
    if (cleaned.length === 0) return null;
    if (cleaned.length === 1) {
      return { type: "course", code: cleaned[0] };
    }
    return {
      type: "allOf",
      rules: cleaned.map((code) => ({ type: "course", code })),
    };
  }

  if (
    (prereqs.type === "allOf" || prereqs.type === "anyOf") &&
    prereqs.rules.length === 0
  ) {
    return null;
  }

  return prereqs;
}

/**
 * Runtime type guard for untrusted JSON (e.g., localStorage / Backup restore).
 */
export function isValidPrerequisiteRule(
  value: unknown
): value is PrerequisiteRule {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;

  if (obj.type === "course") {
    return typeof obj.code === "string" && obj.code.trim().length > 0;
  }
  if (obj.type === "allOf" || obj.type === "anyOf") {
    return (
      Array.isArray(obj.rules) &&
      obj.rules.every((child) => isValidPrerequisiteRule(child))
    );
  }
  if (obj.type === "minCredits") {
    const validLevel =
      obj.level === undefined ||
      obj.level === 1 ||
      obj.level === 2 ||
      obj.level === 3;
    const validCategory =
      obj.category === undefined ||
      obj.category === "Science" ||
      obj.category === "Breadth";
    return (
      typeof obj.credits === "number" &&
      !Number.isNaN(obj.credits) &&
      obj.credits > 0 &&
      validLevel &&
      validCategory
    );
  }
  return false;
}

export function isValidCoursePrerequisites(
  value: unknown
): value is CoursePrerequisites {
  if (Array.isArray(value)) {
    return value.every((item) => typeof item === "string");
  }
  return isValidPrerequisiteRule(value);
}

/**
 * Extracts all unique course codes referenced anywhere in a prerequisite rule.
 */
export function extractPrerequisiteCodes(
  prereqs: CoursePrerequisites | null | undefined
): string[] {
  const rule = normalizePrerequisites(prereqs);
  if (!rule) return [];

  const codes = new Set<string>();
  const walk = (node: PrerequisiteRule) => {
    if (node.type === "course") {
      codes.add(node.code);
    } else if (node.type === "allOf" || node.type === "anyOf") {
      for (const child of node.rules) {
        walk(child);
      }
    }
  };
  walk(rule);
  return Array.from(codes);
}

/**
 * Formats a prerequisite rule into a clean, student-friendly expression.
 * Example: "COMP10002 and (MAST10006 or MAST10008)"
 */
export function formatPrerequisiteRule(
  prereqs: CoursePrerequisites | null | undefined,
  parentType?: "allOf" | "anyOf"
): string {
  const rule = normalizePrerequisites(prereqs);
  if (!rule) return "";

  switch (rule.type) {
    case "course":
      return rule.code;
    case "minCredits": {
      const qualifiers: string[] = [];
      if (rule.level !== undefined) qualifiers.push(`Level ${rule.level}`);
      if (rule.category !== undefined) qualifiers.push(rule.category);
      const qualifierText =
        qualifiers.length > 0 ? ` ${qualifiers.join(" ")}` : "";
      return `at least ${rule.credits}${qualifierText} credits`;
    }
    case "allOf": {
      if (rule.rules.length === 1) {
        return formatPrerequisiteRule(rule.rules[0], parentType);
      }
      const joined = rule.rules
        .map((child) => formatPrerequisiteRule(child, "allOf"))
        .join(" and ");
      return parentType === "anyOf" ? `(${joined})` : joined;
    }
    case "anyOf": {
      if (rule.rules.length === 1) {
        return formatPrerequisiteRule(rule.rules[0], parentType);
      }
      const joined = rule.rules
        .map((child) => formatPrerequisiteRule(child, "anyOf"))
        .join(" or ");
      return parentType === "allOf" ? `(${joined})` : joined;
    }
  }
}

/**
 * Evaluates a recursive PrerequisiteRule against the student's planned courses.
 * Returns whether the rule is satisfied and actionable failure details when not.
 */
export function evaluatePrerequisiteRule(
  rule: PrerequisiteRule,
  context: PrerequisiteEvalContext
): PrerequisiteEvalResult {
  const isZh = context.locale === "zh";

  switch (rule.type) {
    case "course": {
      if (context.waivedCodes?.has(rule.code)) {
        return { satisfied: true, failures: [] };
      }
      const entry = context.plannedByCode.get(rule.code);
      if (!entry) {
        return {
          satisfied: false,
          failures: [
            {
              kind: "missing",
              rule,
              relatedCourseCodes: [rule.code],
              message: isZh
                ? `缺少前置课 ${rule.code}（需在更早学期完成）。`
                : `Missing prerequisite ${rule.code} (must be completed in an earlier semester).`,
            },
          ],
        };
      }
      if (entry.failed) {
        return {
          satisfied: false,
          failures: [
            {
              kind: "missing",
              rule,
              relatedCourseCodes: [rule.code],
              message: isZh
                ? `前置课 ${rule.code} 未及格（${entry.semester.id}），需通过后才能修读本课。`
                : `Prerequisite ${rule.code} is marked as failed (${entry.semester.label}); it must be passed first.`,
            },
          ],
        };
      }
      if (entry.semester.order >= context.targetSemester.order) {
        return {
          satisfied: false,
          failures: [
            {
              kind: "order",
              rule,
              relatedCourseCodes: [rule.code],
              message: isZh
                ? `前置课 ${rule.code} 排在 ${entry.semester.id}，需早于 ${context.targetSemester.id} 完成。`
                : `Prerequisite ${rule.code} is in ${entry.semester.label}; it must be completed strictly earlier than ${context.targetSemester.label}.`,
            },
          ],
        };
      }
      return { satisfied: true, failures: [] };
    }

    case "minCredits": {
      const earnedCredits = context.allPlanned.reduce((sum, entry) => {
        if (entry.failed) return sum;
        if (entry.semester.order >= context.targetSemester.order) return sum;
        if (rule.level !== undefined && entry.course.level !== rule.level) {
          return sum;
        }
        if (
          rule.category !== undefined &&
          entry.course.category !== rule.category
        ) {
          return sum;
        }
        return sum + entry.course.credits;
      }, 0);

      if (earnedCredits >= rule.credits) {
        return { satisfied: true, failures: [] };
      }

      const label = formatPrerequisiteRule(rule);
      return {
        satisfied: false,
        failures: [
          {
            kind: "credits",
            rule,
            relatedCourseCodes: [],
            message: isZh
              ? `需先修满 ${rule.credits} ${
                  rule.level !== undefined ? `Level ${rule.level} ` : ""
                }${rule.category ? `${rule.category} ` : ""}学分（当前已完成 ${earnedCredits} 学分）。`
              : `Requires ${label} completed in earlier semesters (currently ${earnedCredits}).`,
          },
        ],
      };
    }

    case "allOf": {
      const failures: PrerequisiteFailure[] = [];
      for (const child of rule.rules) {
        const res = evaluatePrerequisiteRule(child, context);
        if (!res.satisfied) {
          failures.push(...res.failures);
        }
      }
      return {
        satisfied: failures.length === 0,
        failures,
      };
    }

    case "anyOf": {
      const childResults = rule.rules.map((child) =>
        evaluatePrerequisiteRule(child, context)
      );
      if (childResults.some((res) => res.satisfied)) {
        return { satisfied: true, failures: [] };
      }

      const allCodes = extractPrerequisiteCodes(rule);
      const formatted = formatPrerequisiteRule(rule);

      // Check if any branch is planned in the same or a later semester
      const outOfOrderCodes = Array.from(
        new Set(
          childResults.flatMap((res) =>
            res.failures
              .filter((f) => f.kind === "order")
              .flatMap((f) => f.relatedCourseCodes)
          )
        )
      );

      if (outOfOrderCodes.length > 0) {
        const placedList = outOfOrderCodes
          .map((code) => {
            const sem = context.plannedByCode.get(code)?.semester;
            return sem ? `${code} (${isZh ? sem.id : sem.label})` : code;
          })
          .join(", ");
        return {
          satisfied: false,
          failures: [
            {
              kind: "order",
              rule,
              relatedCourseCodes: allCodes,
              message: isZh
                ? `需在更早学期完成 ${formatted}（当前排在 ${placedList}）。`
                : `Requires ${formatted} in an earlier semester (currently planned in ${placedList}).`,
            },
          ],
        };
      }

      const onlyCreditsFailures = childResults.every((res) =>
        res.failures.every((f) => f.kind === "credits")
      );

      return {
        satisfied: false,
        failures: [
          {
            kind: onlyCreditsFailures ? "credits" : "missing",
            rule,
            relatedCourseCodes: allCodes,
            message: isZh
              ? `缺少前置课：${formatted}（需在更早学期通过）。`
              : `Missing prerequisite: ${formatted} (must be completed in an earlier semester).`,
          },
        ],
      };
    }
  }
}
