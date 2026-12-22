import type { AssessmentItem } from "./types";

export type AssessmentGradeCode =
  | "H1"
  | "H2A"
  | "H2B"
  | "H3"
  | "P"
  | "NH"
  | "N";

export type TargetStatus = "achieved" | "needed" | "impossible";

export interface TargetRequirement {
  label: string;
  targetTotal: number;
  status: TargetStatus;
  /** Minimum average % needed across remaining ungraded weight (0-100), or null if achieved/impossible. */
  requiredPercent: number | null;
  /** Effective minimum % after applying any ungraded Hurdle floor (relevant for Pass). */
  effectivePercent: number | null;
  hurdleBinding: boolean;
}

export interface AssessmentSummary {
  totalWeight: number;
  isWeightValid: boolean;
  completedWeight: number;
  remainingWeight: number;
  /** Locked-in weighted points earned so far (out of 100). */
  earnedPoints: number;
  /** Average percentage across completed items so far, or null if none graded. */
  currentAverage: number | null;
  /** Final weighted total (out of 100) once all items are graded, else null. */
  finalTotalScore: number | null;
  /** Live score suitable for feeding back into Projected WAM (final total if complete, else current average). */
  liveProjectedScore: number | null;
  failedHurdles: AssessmentItem[];
  ungradedHurdles: AssessmentItem[];
  /** True when total >= 50 but a graded Hurdle item fell below its threshold (UniMelb NH). */
  isTechnicalFail: boolean;
  grade: AssessmentGradeCode | null;
  targets: TargetRequirement[];
}

export type AssessmentPresetId = "cs-standard" | "math" | "project";

interface AssessmentTemplateItem {
  name: string;
  weight: number;
  isHurdle?: boolean;
  hurdleThreshold?: number;
  isFinalExam?: boolean;
}

export const ASSESSMENT_PRESETS: Record<
  AssessmentPresetId,
  { label: string; description: string; items: AssessmentTemplateItem[] }
> = {
  "cs-standard": {
    label: "CS Standard",
    description: "Assignments + Mid-sem + 50% Hurdle Final Exam",
    items: [
      { name: "Assignment 1", weight: 15 },
      { name: "Assignment 2", weight: 20 },
      { name: "Mid-semester Test / Quizzes", weight: 15 },
      {
        name: "Final Exam",
        weight: 50,
        isHurdle: true,
        hurdleThreshold: 50,
        isFinalExam: true,
      },
    ],
  },
  math: {
    label: "Math Standard",
    description: "Assignments (20%) + 80% Hurdle Final Exam",
    items: [
      { name: "Weekly Assignments", weight: 20 },
      {
        name: "Final Exam",
        weight: 80,
        isHurdle: true,
        hurdleThreshold: 50,
        isFinalExam: true,
      },
    ],
  },
  project: {
    label: "Project / Capstone",
    description: "Continuous project deliverables with Hurdle checks (no exam)",
    items: [
      { name: "Proposal & Architecture", weight: 20 },
      {
        name: "Implementation & Sprints",
        weight: 40,
        isHurdle: true,
        hurdleThreshold: 50,
      },
      {
        name: "Final Report & Demo",
        weight: 40,
        isHurdle: true,
        hurdleThreshold: 50,
      },
    ],
  },
};

/**
 * Typical UniMelb BSc (CS) assessment templates for core subjects.
 * Always editable by the student to match their specific semester's Handbook.
 */
export const DEFAULT_COURSE_ASSESSMENTS: Record<
  string,
  AssessmentTemplateItem[]
> = {
  COMP10001: [
    { name: "Worksheets & Quizzes", weight: 10 },
    { name: "Project 1", weight: 15 },
    { name: "Project 2", weight: 20 },
    { name: "Mid-semester Test", weight: 15 },
    { name: "Final Exam", weight: 40, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP10002: [
    { name: "Assignment 1 (C)", weight: 15 },
    { name: "Assignment 2 (C)", weight: 20 },
    { name: "Mid-semester Test", weight: 15 },
    { name: "Final Exam", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP20007: [
    { name: "Assignment 1", weight: 15 },
    { name: "Assignment 2", weight: 20 },
    { name: "Mid-semester Test", weight: 15 },
    { name: "Final Exam", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP20003: [
    { name: "Assignment 1", weight: 15 },
    { name: "Assignment 2", weight: 20 },
    { name: "Assignment 3", weight: 15 },
    { name: "Final Exam", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP20008: [
    { name: "Assignment 1", weight: 15 },
    { name: "Assignment 2 (Group)", weight: 25 },
    { name: "Quizzes", weight: 10 },
    { name: "Final Exam", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  SWEN20003: [
    { name: "Project 1 (Java)", weight: 15 },
    { name: "Project 2 (Java)", weight: 25 },
    { name: "Mid-semester Test", weight: 10 },
    { name: "Final Exam", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  INFO20003: [
    { name: "Assignment 1 (ER Modelling)", weight: 10 },
    { name: "Assignment 2 (SQL)", weight: 15 },
    { name: "Assignment 3 (Query Opt)", weight: 15 },
    { name: "Final Exam", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  MAST10005: ASSESSMENT_PRESETS.math.items,
  MAST10006: ASSESSMENT_PRESETS.math.items,
  MAST10007: ASSESSMENT_PRESETS.math.items,
  MAST20004: ASSESSMENT_PRESETS.math.items,
  COMP30022: ASSESSMENT_PRESETS.project.items,
  COMP30023: [
    { name: "Project 1 (OS / C)", weight: 20 },
    { name: "Project 2 (Networking / C)", weight: 20 },
    { name: "Quizzes", weight: 10 },
    { name: "Final Exam", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP30024: [
    { name: "Project Part A", weight: 15 },
    { name: "Project Part B", weight: 25 },
    { name: "Final Exam", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP30026: [
    { name: "Assignment 1", weight: 15 },
    { name: "Assignment 2", weight: 15 },
    { name: "Final Exam", weight: 70, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP30027: [
    { name: "Assignment 1", weight: 20 },
    { name: "Assignment 2 (Group)", weight: 30 },
    { name: "Final Exam", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  SWEN30006: [
    { name: "Project 1 (Design)", weight: 20 },
    { name: "Project 2 (Refactoring)", weight: 30 },
    { name: "Final Exam", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  INFO30005: [
    { name: "Deliverable 1 (UI / Design)", weight: 15 },
    { name: "Deliverable 2 (Full-stack)", weight: 35, isHurdle: true, hurdleThreshold: 50 },
    { name: "Final Exam", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
};

function instantiateTemplates(
  templates: AssessmentTemplateItem[],
  prefix: string
): AssessmentItem[] {
  return templates.map((t, idx) => ({
    id: `${prefix}-${idx + 1}`,
    name: t.name,
    weight: t.weight,
    score: null,
    isHurdle: t.isHurdle,
    hurdleThreshold: t.hurdleThreshold ?? (t.isHurdle ? 50 : undefined),
    isFinalExam: t.isFinalExam,
  }));
}

export function createAssessmentsFromPreset(
  presetId: AssessmentPresetId
): AssessmentItem[] {
  return instantiateTemplates(ASSESSMENT_PRESETS[presetId].items, presetId);
}

export function getDefaultAssessmentsForCourse(
  courseCode: string
): AssessmentItem[] {
  const exact = DEFAULT_COURSE_ASSESSMENTS[courseCode];
  if (exact) {
    return instantiateTemplates(exact, courseCode.toLowerCase());
  }
  if (courseCode.startsWith("MAST")) {
    return createAssessmentsFromPreset("math");
  }
  return createAssessmentsFromPreset("cs-standard");
}

function getBaseGrade(score: number): AssessmentGradeCode {
  if (score >= 80) return "H1";
  if (score >= 75) return "H2A";
  if (score >= 70) return "H2B";
  if (score >= 65) return "H3";
  if (score >= 50) return "P";
  return "N";
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

const TARGET_BENCHMARKS = [
  { label: "Pass (P)", targetTotal: 50 },
  { label: "H2A", targetTotal: 75 },
  { label: "H1", targetTotal: 80 },
] as const;

/**
 * Pure calculation engine for per-course weighted totals, Hurdle NH detection,
 * and reverse-calculating required scores on remaining ungraded assessments.
 */
export function calculateAssessmentSummary(
  items: AssessmentItem[]
): AssessmentSummary {
  const totalWeight = round1(
    items.reduce((sum, item) => sum + (Number.isFinite(item.weight) ? item.weight : 0), 0)
  );
  const isWeightValid = Math.abs(totalWeight - 100) < 0.01;

  let completedWeight = 0;
  let earnedPoints = 0;
  const failedHurdles: AssessmentItem[] = [];
  const ungradedHurdles: AssessmentItem[] = [];

  for (const item of items) {
    const threshold = item.hurdleThreshold ?? 50;
    const hasScore =
      item.score !== null &&
      typeof item.score === "number" &&
      !Number.isNaN(item.score) &&
      item.score >= 0 &&
      item.score <= 100;

    if (hasScore) {
      const score = item.score as number;
      completedWeight += item.weight;
      earnedPoints += (score * item.weight) / 100;
      if (item.isHurdle && score < threshold) {
        failedHurdles.push(item);
      }
    } else if (item.isHurdle) {
      ungradedHurdles.push(item);
    }
  }

  completedWeight = round1(completedWeight);
  earnedPoints = round1(earnedPoints);
  const remainingWeight = round1(Math.max(0, totalWeight - completedWeight));

  const currentAverage =
    completedWeight > 0
      ? round1((earnedPoints / completedWeight) * 100)
      : null;

  const isFullyGraded = totalWeight > 0 && remainingWeight < 0.01;
  const finalTotalScore = isFullyGraded ? earnedPoints : null;
  const liveProjectedScore = isFullyGraded ? finalTotalScore : currentAverage;

  const effectiveTotalForGrade = finalTotalScore ?? earnedPoints;
  const isTechnicalFail =
    failedHurdles.length > 0 && effectiveTotalForGrade >= 50;

  let grade: AssessmentGradeCode | null = null;
  if (completedWeight > 0) {
    if (isTechnicalFail) {
      grade = "NH";
    } else if (failedHurdles.length > 0) {
      grade = "N";
    } else if (finalTotalScore !== null) {
      grade = getBaseGrade(finalTotalScore);
    } else if (currentAverage !== null) {
      grade = getBaseGrade(currentAverage);
    }
  }

  // Highest ungraded hurdle threshold (e.g., 50% on final exam)
  const highestUngradedHurdle =
    ungradedHurdles.length > 0
      ? Math.max(...ungradedHurdles.map((h) => h.hurdleThreshold ?? 50))
      : null;

  const targets: TargetRequirement[] = TARGET_BENCHMARKS.map(
    ({ label, targetTotal }) => {
      // If a hurdle is already failed, passing or hitting any target is impossible
      if (failedHurdles.length > 0) {
        return {
          label,
          targetTotal,
          status: "impossible",
          requiredPercent: null,
          effectivePercent: null,
          hurdleBinding: false,
        };
      }

      if (remainingWeight < 0.01) {
        const achieved = earnedPoints >= targetTotal;
        return {
          label,
          targetTotal,
          status: achieved ? "achieved" : "impossible",
          requiredPercent: null,
          effectivePercent: null,
          hurdleBinding: false,
        };
      }

      const rawNeeded = ((targetTotal - earnedPoints) / remainingWeight) * 100;
      const neededRounded = round1(Math.max(0, rawNeeded));

      if (rawNeeded > 100.001) {
        return {
          label,
          targetTotal,
          status: "impossible",
          requiredPercent: round1(rawNeeded),
          effectivePercent: null,
          hurdleBinding: false,
        };
      }

      const hurdleFloor = highestUngradedHurdle ?? 0;
      const hurdleBinding = highestUngradedHurdle !== null && hurdleFloor > rawNeeded;

      if (rawNeeded <= 0 && !hurdleBinding) {
        return {
          label,
          targetTotal,
          status: "achieved",
          requiredPercent: 0,
          effectivePercent: 0,
          hurdleBinding: false,
        };
      }

      const effective = round1(Math.max(neededRounded, hurdleFloor));
      return {
        label,
        targetTotal,
        status: "needed",
        requiredPercent: neededRounded,
        effectivePercent: effective,
        hurdleBinding,
      };
    }
  );

  return {
    totalWeight,
    isWeightValid,
    completedWeight,
    remainingWeight,
    earnedPoints,
    currentAverage,
    finalTotalScore,
    liveProjectedScore,
    failedHurdles,
    ungradedHurdles,
    isTechnicalFail,
    grade,
    targets,
  };
}

/**
 * Lightweight parser for UniMelb Handbook Assessment text pasted by the user.
 * Supports common formats like:
 *   "Assignment 1 (15%)"
 *   "Mid-semester test - 20%"
 *   "End-of-semester examination\t50%\tHurdle"
 */
export function parseHandbookAssessmentText(rawText: string): AssessmentItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const items: AssessmentItem[] = [];
  let standaloneExamHurdle = false;

  for (const line of lines) {
    // Skip obvious table header lines
    if (/^(assessment|task|component)\b.*\b(weight|weighting|percentage|%)/i.test(line)) {
      continue;
    }

    const percentMatches = Array.from(line.matchAll(/(\d+(?:\.\d+)?)\s*%/g));
    if (percentMatches.length === 0) {
      // Standalone hurdle note mentioning the exam (e.g., "Hurdle requirement: must pass the final exam")
      if (/hurdle/i.test(line) && /exam/i.test(line)) {
        standaloneExamHurdle = true;
      }
      continue;
    }

    const weight = Number(percentMatches[0][1]);
    if (Number.isNaN(weight) || weight <= 0 || weight > 100) continue;

    const isHurdle =
      /hurdle|must\s+pass|minimum\s+mark|minimum\s+score/i.test(line);
    const isFinalExam =
      /final\s+exam|end[- ]of[- ]semester\s+exam|written\s+exam|\bexamination\b|\bexam\b/i.test(
        line
      );

    let hurdleThreshold: number | undefined = isHurdle ? 50 : undefined;
    if (isHurdle && percentMatches.length >= 2) {
      const secondPct = Number(percentMatches[1][1]);
      if (!Number.isNaN(secondPct) && secondPct > 0 && secondPct <= 100) {
        hurdleThreshold = secondPct;
      }
    }

    // Extract clean name: prefer first tab column, else text before the first percentage
    let name = "";
    if (line.includes("\t")) {
      name = line.split("\t")[0].trim();
    } else {
      const idx = percentMatches[0].index ?? 0;
      name = line.slice(0, idx).trim();
    }

    // Clean leading bullets and trailing punctuation / open parens
    name = name
      .replace(/^[-*•\d.)]+\s*/, "")
      .replace(/[\s\-–—:(,]+$/, "")
      .trim();

    if (!name) {
      name = isFinalExam ? "Final Exam" : `Assessment ${items.length + 1}`;
    }

    items.push({
      id: `parsed-${items.length + 1}`,
      name,
      weight,
      score: null,
      isHurdle,
      hurdleThreshold,
      isFinalExam,
    });
  }

  if (standaloneExamHurdle) {
    for (const item of items) {
      if (item.isFinalExam && !item.isHurdle) {
        item.isHurdle = true;
        item.hurdleThreshold = 50;
      }
    }
  }

  return items;
}
