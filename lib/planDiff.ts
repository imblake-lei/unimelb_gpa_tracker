import type { Course, DegreePlan } from "./types";
import { calculateWamSummary } from "./wam";

export interface PlanDiffInput {
  id: string;
  name: string;
  plan: DegreePlan;
  /** Full catalog available to this plan (built-ins + placeholders + its custom courses). */
  catalog: Course[];
}

export interface PlanSideSummary {
  id: string;
  name: string;
  totalCredits: number;
  courseCount: number;
  actualWam: number | null;
  projectedWam: number | null;
}

export interface MovedCourseRow {
  courseCode: string;
  fromSemesterId: string;
  toSemesterId: string;
}

export interface PlanDiffResult {
  a: PlanSideSummary;
  b: PlanSideSummary;
  creditsDelta: number;
  actualWamDelta: number | null;
  projectedWamDelta: number | null;
  /** Courses only present in plan A. */
  onlyInA: string[];
  /** Courses only present in plan B. */
  onlyInB: string[];
  /** Courses present in both but scheduled in a different semester. */
  movedCourses: MovedCourseRow[];
  /** Courses present in both, same semester. */
  sharedCourses: string[];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function summarizePlanForDiff(input: PlanDiffInput): PlanSideSummary {
  const summary = calculateWamSummary(input.plan.plannedCourses, input.catalog);
  return {
    id: input.id,
    name: input.name,
    totalCredits: summary.credits.total,
    courseCount: input.plan.plannedCourses.length,
    actualWam: summary.actualWam,
    projectedWam: summary.projectedWam,
  };
}

function deltaOrNull(a: number | null, b: number | null): number | null {
  if (a === null || b === null) return null;
  return round2(a - b);
}

/**
 * Compares two degree plans: credits & WAM movement, exclusive subjects,
 * and which shared subjects changed semester.
 */
export function diffDegreePlans(
  a: PlanDiffInput,
  b: PlanDiffInput
): PlanDiffResult {
  const sideA = summarizePlanForDiff(a);
  const sideB = summarizePlanForDiff(b);

  const semestersA = new Map<string, string>();
  for (const planned of a.plan.plannedCourses) {
    semestersA.set(planned.courseCode, planned.semesterId);
  }
  const semestersB = new Map<string, string>();
  for (const planned of b.plan.plannedCourses) {
    semestersB.set(planned.courseCode, planned.semesterId);
  }

  const onlyInA: string[] = [];
  const onlyInB: string[] = [];
  const movedCourses: MovedCourseRow[] = [];
  const sharedCourses: string[] = [];

  for (const [code, semesterId] of semestersA) {
    if (!semestersB.has(code)) {
      onlyInA.push(code);
      continue;
    }
    const otherSemester = semestersB.get(code)!;
    if (otherSemester === semesterId) {
      sharedCourses.push(code);
    } else {
      movedCourses.push({
        courseCode: code,
        fromSemesterId: semesterId,
        toSemesterId: otherSemester,
      });
    }
  }

  for (const code of semestersB.keys()) {
    if (!semestersA.has(code)) onlyInB.push(code);
  }

  return {
    a: sideA,
    b: sideB,
    creditsDelta: round2(sideB.totalCredits - sideA.totalCredits),
    actualWamDelta: deltaOrNull(sideB.actualWam, sideA.actualWam),
    projectedWamDelta: deltaOrNull(sideB.projectedWam, sideA.projectedWam),
    onlyInA: onlyInA.sort(),
    onlyInB: onlyInB.sort(),
    movedCourses: movedCourses.sort((x, y) =>
      x.courseCode.localeCompare(y.courseCode)
    ),
    sharedCourses: sharedCourses.sort(),
  };
}
