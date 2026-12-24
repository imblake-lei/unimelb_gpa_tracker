import { describe, expect, it } from "vitest";
import {
  calculatePerspectiveForecastWam,
  calculateWamSummaryForPerspective,
  courseMatchesWamPerspective,
} from "./wam";
import type { Course, PlannedCourse } from "./types";

const catalog: Course[] = [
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
    code: "COMP20003",
    name: "Algorithms & Data Structures",
    credits: 12.5,
    level: 2,
    category: "Science",
    semesters: ["S1"],
    prerequisites: [],
  },
  {
    code: "COMP30023",
    name: "Computer Systems",
    credits: 12.5,
    level: 3,
    category: "Science",
    semesters: ["S2"],
    prerequisites: [],
    isCore: true,
  },
  {
    code: "COMP30026",
    name: "Models of Computation",
    credits: 12.5,
    level: 3,
    category: "Science",
    semesters: ["S1"],
    prerequisites: [],
    isCore: true,
  },
  {
    code: "MUSI20164",
    name: "Breadth Subject",
    credits: 12.5,
    level: 2,
    category: "Breadth",
    semesters: ["S1"],
    prerequisites: [],
  },
];

const planned: PlannedCourse[] = [
  { courseCode: "COMP10001", semesterId: "Y1-S1", score: 65, gradeStatus: "actual" },
  { courseCode: "COMP20003", semesterId: "Y2-S1", score: 80, gradeStatus: "actual" },
  { courseCode: "MUSI20164", semesterId: "Y2-S1", score: 90, gradeStatus: "actual" },
  { courseCode: "COMP30023", semesterId: "Y3-S2", score: 75, gradeStatus: "actual" },
  { courseCode: "COMP30026", semesterId: "Y3-S1", score: null, gradeStatus: "expected" },
];

describe("courseMatchesWamPerspective", () => {
  it("matches overall, Level 2/3 and CS Core perspectives", () => {
    const l1 = catalog[0];
    const l2Breadth = catalog[4];
    const core = catalog[2];

    expect(courseMatchesWamPerspective(l1, "overall")).toBe(true);
    expect(courseMatchesWamPerspective(l1, "level23")).toBe(false);
    expect(courseMatchesWamPerspective(l1, "csCore")).toBe(false);

    expect(courseMatchesWamPerspective(l2Breadth, "level23")).toBe(true);
    expect(courseMatchesWamPerspective(l2Breadth, "csCore")).toBe(false);

    expect(courseMatchesWamPerspective(core, "level23")).toBe(true);
    expect(courseMatchesWamPerspective(core, "csCore")).toBe(true);
  });
});

describe("calculateWamSummaryForPerspective", () => {
  it("returns the overall WAM for the default perspective", () => {
    const summary = calculateWamSummaryForPerspective(
      planned,
      catalog,
      "overall"
    );
    // (65 + 80 + 90 + 75) / 4 = 77.5
    expect(summary.actualWam).toBeCloseTo(77.5, 5);
    expect(summary.actualGradedCredits).toBe(50);
    expect(summary.credits.total).toBe(62.5);
  });

  it("restricts to Level 2 & Level 3 subjects", () => {
    const summary = calculateWamSummaryForPerspective(
      planned,
      catalog,
      "level23"
    );
    // (80 + 90 + 75) / 3 = 81.666…
    expect(summary.actualWam).toBeCloseTo(81.6667, 3);
    expect(summary.actualGradedCredits).toBe(37.5);
    expect(summary.credits.level1).toBe(0);
  });

  it("restricts to CS Core subjects and accepts a course map catalog", () => {
    const courseMap = new Map(catalog.map((c) => [c.code, c]));
    const summary = calculateWamSummaryForPerspective(
      planned,
      courseMap,
      "csCore"
    );
    expect(summary.actualWam).toBeCloseTo(75, 5);
    expect(summary.actualGradedCredits).toBe(12.5);
    // Ungraded core course still counts toward the perspective credit slice
    expect(summary.credits.total).toBe(25);
  });

  it("returns a null WAM when the perspective has no graded subjects", () => {
    const summary = calculateWamSummaryForPerspective(
      planned.filter((p) => p.courseCode === "COMP10001"),
      catalog,
      "csCore"
    );
    expect(summary.actualWam).toBeNull();
    expect(summary.credits.total).toBe(0);
  });
});

describe("calculatePerspectiveForecastWam", () => {
  const entries = [
    { courseCode: "COMP10001", credits: 12.5, score: 65 },
    { courseCode: "COMP20003", credits: 12.5, score: 80 },
    { courseCode: "COMP30023", credits: 12.5, score: 88 },
    { courseCode: "MUSI20164", credits: 12.5, score: 95 },
  ];

  it("credit-weights forecast entries within the perspective", () => {
    const overall = calculatePerspectiveForecastWam(
      entries,
      catalog,
      "overall"
    );
    expect(overall.credits).toBe(50);
    expect(overall.projectedWam).toBeCloseTo((65 + 80 + 88 + 95) / 4, 5);

    const core = calculatePerspectiveForecastWam(entries, catalog, "csCore");
    expect(core.credits).toBe(12.5);
    expect(core.projectedWam).toBeCloseTo(88, 5);
  });

  it("returns null when nothing in the perspective is scored", () => {
    const res = calculatePerspectiveForecastWam(
      [{ courseCode: "COMP10001", credits: 12.5, score: 70 }],
      catalog,
      "csCore"
    );
    expect(res.projectedWam).toBeNull();
    expect(res.credits).toBe(0);
  });
});
