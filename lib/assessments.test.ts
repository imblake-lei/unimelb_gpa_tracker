import { describe, expect, it } from "vitest";
import coursesData from "../data/courses.json";
import {
  DEFAULT_COURSE_ASSESSMENTS,
  calculateAssessmentSummary,
  computeAssessmentPercent,
  createAssessmentsFromPreset,
  getCourseAssessmentMeta,
  getDefaultAssessmentsForCourse,
  parseHandbookAssessmentText,
  resolveSyncedAssessmentScore,
  solveFinalExamFromTotal,
} from "./assessments";
import type { AssessmentItem, Course } from "./types";

describe("calculateAssessmentSummary", () => {
  it("calculates locked-in points, current average, and reverse-calculates final exam targets", () => {
    // 50% coursework scored at 80% average -> 40 locked-in points, 50% final exam remaining (with 50% hurdle)
    const items: AssessmentItem[] = [
      { id: "a1", name: "Assignment 1", weight: 20, score: 85 },
      { id: "a2", name: "Assignment 2", weight: 30, score: 76.67 },
      {
        id: "exam",
        name: "Final Exam",
        weight: 50,
        score: null,
        isHurdle: true,
        hurdleThreshold: 50,
        isFinalExam: true,
      },
    ];

    const summary = calculateAssessmentSummary(items);
    expect(summary.totalWeight).toBe(100);
    expect(summary.isWeightValid).toBe(true);
    expect(summary.completedWeight).toBe(50);
    expect(summary.remainingWeight).toBe(50);
    expect(summary.earnedPoints).toBe(40);
    expect(summary.currentAverage).toBe(80);
    expect(summary.finalTotalScore).toBeNull();
    expect(summary.liveProjectedScore).toBe(80);
    expect(summary.isTechnicalFail).toBe(false);

    // Pass (50): raw needed = (50 - 40) / 50 * 100 = 20%, but Hurdle requires 50%!
    const passTarget = summary.targets.find((t) => t.targetTotal === 50)!;
    expect(passTarget.status).toBe("needed");
    expect(passTarget.requiredPercent).toBe(20);
    expect(passTarget.effectivePercent).toBe(50);
    expect(passTarget.hurdleBinding).toBe(true);

    // H2A (75): (75 - 40) / 50 * 100 = 70%
    const h2aTarget = summary.targets.find((t) => t.targetTotal === 75)!;
    expect(h2aTarget.status).toBe("needed");
    expect(h2aTarget.effectivePercent).toBe(70);
    expect(h2aTarget.hurdleBinding).toBe(false);

    // H1 (80): (80 - 40) / 50 * 100 = 80%
    const h1Target = summary.targets.find((t) => t.targetTotal === 80)!;
    expect(h1Target.status).toBe("needed");
    expect(h1Target.effectivePercent).toBe(80);
  });

  it("detects UniMelb NH (Technical Fail) when total >= 50 but a Hurdle item fails", () => {
    // Coursework 90% (45 pts) + Final Exam 40% (20 pts) = 65 total, but Exam < 50% Hurdle -> NH!
    const items: AssessmentItem[] = [
      { id: "cw", name: "Coursework", weight: 50, score: 90 },
      {
        id: "exam",
        name: "Final Exam",
        weight: 50,
        score: 40,
        isHurdle: true,
        hurdleThreshold: 50,
        isFinalExam: true,
      },
    ];

    const summary = calculateAssessmentSummary(items);
    expect(summary.finalTotalScore).toBe(65);
    expect(summary.failedHurdles).toHaveLength(1);
    expect(summary.isTechnicalFail).toBe(true);
    expect(summary.grade).toBe("NH");
    expect(summary.targets.every((t) => t.status === "impossible")).toBe(true);
    // UniMelb NH policy: synced WAM score is capped at 49
    expect(resolveSyncedAssessmentScore(summary, null)).toBe(49);
    expect(resolveSyncedAssessmentScore(summary, 65)).toBe(49);
  });

  it("marks unreachable targets as impossible and already-secured non-hurdle targets as achieved", () => {
    // Earned 25 pts out of 50% weight -> max possible total is 75 (so H1 = 80 is impossible)
    const items: AssessmentItem[] = [
      { id: "a1", name: "Mid-sem", weight: 50, score: 50 },
      { id: "a2", name: "Final Project", weight: 50, score: null }, // no hurdle
    ];

    const summary = calculateAssessmentSummary(items);
    expect(summary.earnedPoints).toBe(25);

    const h1 = summary.targets.find((t) => t.targetTotal === 80)!;
    expect(h1.status).toBe("impossible");

    // If earned >= 50 with no hurdle remaining, Pass is already achieved
    const safeItems: AssessmentItem[] = [
      { id: "a1", name: "Assignments", weight: 60, score: 90 }, // 54 pts locked in
      { id: "a2", name: "Final Report", weight: 40, score: null },
    ];
    const safeSummary = calculateAssessmentSummary(safeItems);
    const pass = safeSummary.targets.find((t) => t.targetTotal === 50)!;
    expect(pass.status).toBe("achieved");
  });

  it("flags invalid total weight when weights do not sum to 100%", () => {
    const items: AssessmentItem[] = [
      { id: "a1", name: "Part 1", weight: 40, score: 80 },
      { id: "a2", name: "Part 2", weight: 40, score: null },
    ];
    const summary = calculateAssessmentSummary(items);
    expect(summary.totalWeight).toBe(80);
    expect(summary.isWeightValid).toBe(false);
  });

  it("provides valid 100%-weight presets and default templates for CS & Math courses", () => {
    for (const preset of ["cs-standard", "math", "project"] as const) {
      const items = createAssessmentsFromPreset(preset);
      expect(calculateAssessmentSummary(items).isWeightValid).toBe(true);
    }

    const comp20007 = getDefaultAssessmentsForCourse("COMP20007");
    expect(calculateAssessmentSummary(comp20007).isWeightValid).toBe(true);
    expect(comp20007.some((i) => i.isHurdle)).toBe(true);

    const mast10006 = getDefaultAssessmentsForCourse("MAST10006");
    expect(mast10006.find((i) => i.isFinalExam)?.weight).toBe(60);

    const mast10007 = getDefaultAssessmentsForCourse("MAST10007");
    expect(mast10007.map((i) => i.weight)).toEqual([15, 10, 15, 60]);
    expect(mast10007.some((i) => i.isHurdle)).toBe(false);

    const comp30023 = getDefaultAssessmentsForCourse("COMP30023");
    expect(comp30023.map((i) => i.weight)).toEqual([30, 10, 10, 50]);

    const econ10003 = getDefaultAssessmentsForCourse("ECON10003");
    expect(econ10003.map((i) => i.weight)).toEqual([20, 10, 15, 5, 10, 40]);
    expect(econ10003.find((i) => i.isFinalExam)?.isHurdle).toBe(true);

    const ccdp10003 = getDefaultAssessmentsForCourse("CCDP10003");
    expect(ccdp10003.map((i) => i.weight)).toEqual([20, 30, 50]);

    const fnce10002 = getDefaultAssessmentsForCourse("FNCE10002");
    expect(fnce10002.some((i) => i.isHurdle)).toBe(false);

    const comp10002 = getDefaultAssessmentsForCourse("COMP10002");
    expect(comp10002).toHaveLength(6);
    expect(calculateAssessmentSummary(comp10002).isWeightValid).toBe(true);

    const swen20003 = getDefaultAssessmentsForCourse("SWEN20003");
    expect(swen20003).toHaveLength(7);
    expect(swen20003.filter((i) => i.isHurdle)).toHaveLength(1);
    expect(calculateAssessmentSummary(swen20003).isWeightValid).toBe(true);

    // Every built-in course in data/courses.json has a verified 100%-weight default template & meta
    const builtInCourses = coursesData as Course[];
    for (const course of builtInCourses) {
      expect(DEFAULT_COURSE_ASSESSMENTS[course.code]).toBeDefined();
      expect(getCourseAssessmentMeta(course.code)).not.toBeNull();
      const items = getDefaultAssessmentsForCourse(course.code);
      expect(calculateAssessmentSummary(items).isWeightValid).toBe(true);
    }
  });

  it("converts raw marks / full marks (e.g. 19 / 20) into percentage and weighted points", () => {
    expect(computeAssessmentPercent(19, 20)).toBe(95);
    expect(computeAssessmentPercent(14, 15)).toBe(93.33);
    expect(computeAssessmentPercent(null, 20)).toBeNull();

    const items: AssessmentItem[] = [
      { id: "t1", name: "Mid-Semester Test", weight: 10, score: null, rawScore: 19, maxScore: 20 },
      { id: "ex", name: "Final Exam", weight: 90, score: null },
    ];
    const summary = calculateAssessmentSummary(items);
    expect(summary.completedWeight).toBe(10);
    expect(summary.earnedPoints).toBe(9.5);
    expect(summary.currentAverage).toBe(95);
  });

  it("reverse-calculates implied Final Exam score from a known or target Final Subject Mark", () => {
    // Coursework: 33 locked-in pts out of 40% weight; Final Exam: 60% weight (max 120 marks, 50% hurdle)
    const items: AssessmentItem[] = [
      { id: "cw1", name: "Assignments", weight: 40, score: 82.5 }, // 33.0 pts
      {
        id: "exam",
        name: "Final Exam",
        weight: 60,
        score: null,
        maxScore: 120,
        isHurdle: true,
        hurdleThreshold: 50,
        isFinalExam: true,
      },
    ];

    // Official result came out as 81 -> (81 - 33) / 60 * 100 = 80.0% (96 / 120)
    const res81 = solveFinalExamFromTotal(items, 81);
    expect(res81).not.toBeNull();
    expect(res81?.mode).toBe("final-exam");
    expect(res81?.impliedPercent).toBe(80);
    expect(res81?.impliedRawMark).toBe(96);
    expect(res81?.isReachable).toBe(true);
    expect(res81?.wouldFailHurdle).toBe(false);

    // Final mark of 60 -> (60 - 33) / 60 * 100 = 45.0% -> flags hurdle warning (< 50%)
    const res60 = solveFinalExamFromTotal(items, 60);
    expect(res60?.impliedPercent).toBe(45);
    expect(res60?.wouldFailHurdle).toBe(true);

    // Impossible mark (95 -> needs 103.3%)
    const res95 = solveFinalExamFromTotal(items, 95);
    expect(res95?.isReachable).toBe(false);
    expect(res95?.impliedPercent).toBeGreaterThan(100);
  });
});

describe("parseHandbookAssessmentText", () => {
  it("parses pasted UniMelb Handbook assessment lines with weights and hurdles", () => {
    const sample = `
      Assessment\tWeighting\tDue
      Project 1 (C programming)\t15%\tWeek 6
      Project 2 (Algorithms)\t20%\tWeek 11
      Mid-semester test (15%)
      End-of-semester written examination - 50% (Hurdle: 50% required)
    `;

    const parsed = parseHandbookAssessmentText(sample);
    expect(parsed).toHaveLength(4);
    expect(parsed[0]).toMatchObject({ name: "Project 1 (C programming)", weight: 15, isHurdle: false });
    expect(parsed[1]).toMatchObject({ name: "Project 2 (Algorithms)", weight: 20, isHurdle: false });
    expect(parsed[2]).toMatchObject({ name: "Mid-semester test", weight: 15 });
    expect(parsed[3]).toMatchObject({
      name: "End-of-semester written examination",
      weight: 50,
      isHurdle: true,
      hurdleThreshold: 50,
      isFinalExam: true,
    });
    expect(calculateAssessmentSummary(parsed).isWeightValid).toBe(true);
  });

  it("attaches standalone exam hurdle notes to parsed final exam items", () => {
    const sample = `
      - Weekly quizzes (20%)
      - Final Exam (80%)
      Hurdle requirement: Students must pass the final exam to pass the subject.
    `;
    const parsed = parseHandbookAssessmentText(sample);
    expect(parsed).toHaveLength(2);
    expect(parsed[1].isFinalExam).toBe(true);
    expect(parsed[1].isHurdle).toBe(true);
    expect(parsed[1].hurdleThreshold).toBe(50);
  });
});
