import { describe, expect, it } from "vitest";
import {
  calculateTargetWamRequired,
  calculateWamSummary,
  getUnimelbGrade,
} from "./wam";
import type { Course, PlannedCourse } from "./types";

const sampleCatalog: Course[] = [
  {
    code: "COMP10001",
    name: "Foundations of Computing",
    credits: 12.5,
    level: 1,
    category: "Science",
    semesters: ["S1", "S2"],
    prerequisites: [],
  },
  {
    code: "ECON10004",
    name: "Introductory Microeconomics",
    credits: 12.5,
    level: 1,
    category: "Breadth",
    semesters: ["S1", "S2"],
    prerequisites: [],
  },
  {
    code: "COMP30099",
    name: "Capstone Research Project",
    credits: 25,
    level: 3,
    category: "Science",
    semesters: ["S2"],
    prerequisites: [],
  },
];

describe("calculateWamSummary", () => {
  it("returns nulls and zeros when plan is empty", () => {
    const result = calculateWamSummary([], sampleCatalog);
    expect(result.actualWam).toBeNull();
    expect(result.projectedWam).toBeNull();
    expect(result.credits.total).toBe(0);
  });

  it("separates actual WAM from projected WAM and weights by credits", () => {
    const planned: PlannedCourse[] = [
      { courseCode: "COMP10001", semesterId: "Y1-S1", score: 80, gradeStatus: "actual" },
      { courseCode: "ECON10004", semesterId: "Y1-S1", score: 70, gradeStatus: "actual" },
      // 25-credit course with expected score 90
      { courseCode: "COMP30099", semesterId: "Y3-S2", score: 90, gradeStatus: "expected" },
    ];

    const result = calculateWamSummary(planned, sampleCatalog);

    // Actual: (80*12.5 + 70*12.5) / 25 = 75
    expect(result.actualWam).toBeCloseTo(75, 5);
    expect(result.actualGradedCredits).toBe(25);

    // Projected: (80*12.5 + 70*12.5 + 90*25) / 50 = (1000 + 875 + 2250) / 50 = 82.5
    expect(result.projectedWam).toBeCloseTo(82.5, 5);
    expect(result.projectedGradedCredits).toBe(50);

    // Credits breakdown
    expect(result.credits.total).toBe(50);
    expect(result.credits.science).toBe(37.5);
    expect(result.credits.breadth).toBe(12.5);
    expect(result.credits.level1).toBe(25);
    expect(result.credits.level1Breadth).toBe(12.5);
    expect(result.credits.level3).toBe(25);
    expect(result.credits.level3Science).toBe(25);
  });

  it("ignores ungraded courses (null score) in WAM but counts their planned credits", () => {
    const planned: PlannedCourse[] = [
      { courseCode: "COMP10001", semesterId: "Y1-S1", score: 84, gradeStatus: "actual" },
      { courseCode: "ECON10004", semesterId: "Y1-S2", score: null, gradeStatus: "expected" },
    ];

    const result = calculateWamSummary(planned, sampleCatalog);
    expect(result.actualWam).toBeCloseTo(84, 5);
    expect(result.projectedWam).toBeCloseTo(84, 5);
    expect(result.credits.total).toBe(25);
  });

  it("excludes Pass/Fail subjects (e.g. SCIE10005) from WAM and target WAM pool while counting their credits", () => {
    const catalogWithPF: Course[] = [
      ...sampleCatalog,
      {
        code: "SCIE10005",
        name: "Today's Science, Tomorrow's World",
        credits: 12.5,
        level: 1,
        category: "Science",
        semesters: ["S1", "S2"],
        isPassFail: true,
        prerequisites: [],
      },
    ];
    const planned: PlannedCourse[] = [
      { courseCode: "COMP10001", semesterId: "Y1-S1", score: 80, gradeStatus: "actual" },
      // Even if a score is present (e.g. Pass marker), it must NOT enter Actual or Projected WAM
      { courseCode: "SCIE10005", semesterId: "Y1-S1", score: 100, gradeStatus: "actual" },
    ];

    const summary = calculateWamSummary(planned, catalogWithPF);
    expect(summary.credits.total).toBe(25);
    expect(summary.credits.science).toBe(25);
    expect(summary.passFailCredits).toBe(12.5);
    expect(summary.actualGradedCredits).toBe(12.5);
    expect(summary.projectedGradedCredits).toBe(12.5);
    expect(summary.actualWam).toBeCloseTo(80, 5);
    expect(summary.projectedWam).toBeCloseTo(80, 5);

    // Target WAM pool excludes the 12.5 Pass/Fail credits (300 - 12.5 = 287.5 WAM-eligible pool)
    const target = calculateTargetWamRequired(summary, 80, 300);
    expect(target.totalPoolCredits).toBe(287.5);
    expect(target.remainingCredits).toBe(275);
  });
});

describe("getUnimelbGrade", () => {
  it("maps scores to UniMelb grade bands", () => {
    expect(getUnimelbGrade(85)).toBe("H1");
    expect(getUnimelbGrade(77)).toBe("H2A");
    expect(getUnimelbGrade(72)).toBe("H2B");
    expect(getUnimelbGrade(66)).toBe("H3");
    expect(getUnimelbGrade(55)).toBe("P");
    expect(getUnimelbGrade(45)).toBe("N");
    expect(getUnimelbGrade(null)).toBeNull();
  });
});

describe("calculateTargetWamRequired", () => {
  it("computes required average across remaining credits to reach target graduation WAM", () => {
    const summary = {
      actualWam: 76,
      projectedWam: 78,
      actualGradedCredits: 150,
      projectedGradedCredits: 300,
      credits: {
        total: 300,
        science: 237.5,
        breadth: 62.5,
        level1: 100,
        level2: 100,
        level3: 100,
        level1Breadth: 25,
        level3Science: 87.5,
      },
    };

    // (80 * 300 - 76 * 150) / 150 = 84.0
    const res80 = calculateTargetWamRequired(summary, 80);
    expect(res80.status).toBe("needed");
    expect(res80.remainingCredits).toBe(150);
    expect(res80.requiredAverage).toBe(84);

    // Impossible target: 90 WAM needs (90*300 - 76*150)/150 = 104 > 100
    const res90 = calculateTargetWamRequired(summary, 90);
    expect(res90.status).toBe("impossible");
    expect(res90.requiredAverage).toBe(104);
  });
});
