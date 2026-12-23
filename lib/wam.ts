import type { Course, PlannedCourse } from "./types";

export interface CreditBreakdown {
  total: number;
  science: number;
  breadth: number;
  level1: number;
  level2: number;
  level3: number;
  level1Breadth: number;
  level3Science: number;
}

export interface WamSummary {
  actualWam: number | null;
  projectedWam: number | null;
  actualGradedCredits: number;
  projectedGradedCredits: number;
  /** Credits from ungraded Pass/Fail subjects (e.g. SCIE10005) excluded from WAM. */
  passFailCredits?: number;
  credits: CreditBreakdown;
}

export type UnimelbGradeCode = "H1" | "H2A" | "H2B" | "H3" | "P" | "N";

export function getUnimelbGrade(score: number | null): UnimelbGradeCode | null {
  if (score === null || Number.isNaN(score)) return null;
  if (score >= 80) return "H1";
  if (score >= 75) return "H2A";
  if (score >= 70) return "H2B";
  if (score >= 65) return "H3";
  if (score >= 50) return "P";
  return "N";
}

export function calculateWamSummary(
  plannedCourses: PlannedCourse[],
  courseCatalog: Course[]
): WamSummary {
  const courseMap = new Map<string, Course>();
  for (const course of courseCatalog) {
    courseMap.set(course.code, course);
  }

  const credits: CreditBreakdown = {
    total: 0,
    science: 0,
    breadth: 0,
    level1: 0,
    level2: 0,
    level3: 0,
    level1Breadth: 0,
    level3Science: 0,
  };

  let actualWeightedSum = 0;
  let actualGradedCredits = 0;
  let projectedWeightedSum = 0;
  let projectedGradedCredits = 0;
  let passFailCredits = 0;

  for (const planned of plannedCourses) {
    const course = courseMap.get(planned.courseCode);
    if (!course) continue;

    const c = course.credits;
    credits.total += c;

    if (course.category === "Science") {
      credits.science += c;
    } else {
      credits.breadth += c;
    }

    if (course.level === 1) {
      credits.level1 += c;
      if (course.category === "Breadth") {
        credits.level1Breadth += c;
      }
    } else if (course.level === 2) {
      credits.level2 += c;
    } else if (course.level === 3) {
      credits.level3 += c;
      if (course.category === "Science") {
        credits.level3Science += c;
      }
    }

    // Pass/Fail subjects (e.g., SCIE10005) count toward degree credits but never enter WAM
    if (course.isPassFail) {
      passFailCredits += c;
      continue;
    }

    const hasValidScore =
      planned.score !== null &&
      typeof planned.score === "number" &&
      !Number.isNaN(planned.score) &&
      planned.score >= 0 &&
      planned.score <= 100;

    if (hasValidScore) {
      const score = planned.score as number;
      projectedWeightedSum += score * c;
      projectedGradedCredits += c;

      if (planned.gradeStatus === "actual") {
        actualWeightedSum += score * c;
        actualGradedCredits += c;
      }
    }
  }

  return {
    actualWam:
      actualGradedCredits > 0 ? actualWeightedSum / actualGradedCredits : null,
    projectedWam:
      projectedGradedCredits > 0
        ? projectedWeightedSum / projectedGradedCredits
        : null,
    actualGradedCredits,
    projectedGradedCredits,
    passFailCredits,
    credits,
  };
}

export interface TargetWamResult {
  targetWam: number;
  remainingCredits: number;
  totalPoolCredits: number;
  status: "achieved" | "needed" | "impossible";
  requiredAverage: number | null;
}

/**
 * Reverse-calculates the average score needed across remaining ungraded credits
 * (relative to 300-credit degree total) to reach a desired graduation WAM.
 */
export function calculateTargetWamRequired(
  summary: WamSummary,
  targetWam: number,
  degreeTargetCredits = 300
): TargetWamResult {
  const completedCredits = summary.actualGradedCredits;
  const currentWam = summary.actualWam ?? 0;
  const passFailCredits = summary.passFailCredits ?? 0;
  const wamEligibleTotal = Math.max(
    0,
    Math.max(degreeTargetCredits, summary.credits.total) - passFailCredits
  );
  const totalPoolCredits = Math.max(wamEligibleTotal, completedCredits);
  const remainingCredits = Math.max(0, totalPoolCredits - completedCredits);

  if (remainingCredits <= 0) {
    return {
      targetWam,
      remainingCredits: 0,
      totalPoolCredits,
      status: currentWam >= targetWam ? "achieved" : "impossible",
      requiredAverage: null,
    };
  }

  const rawRequired =
    (targetWam * totalPoolCredits - currentWam * completedCredits) /
    remainingCredits;

  if (rawRequired <= 0) {
    return {
      targetWam,
      remainingCredits,
      totalPoolCredits,
      status: "achieved",
      requiredAverage: 0,
    };
  }

  if (rawRequired > 100) {
    return {
      targetWam,
      remainingCredits,
      totalPoolCredits,
      status: "impossible",
      requiredAverage: Math.round(rawRequired * 10) / 10,
    };
  }

  return {
    targetWam,
    remainingCredits,
    totalPoolCredits,
    status: "needed",
    requiredAverage: Math.round(rawRequired * 10) / 10,
  };
}
