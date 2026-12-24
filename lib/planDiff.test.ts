import { describe, expect, it } from "vitest";
import { diffDegreePlans, summarizePlanForDiff } from "./planDiff";
import type { Course, DegreePlan } from "./types";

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
    code: "COMP10002",
    name: "Foundations of Algorithms",
    credits: 12.5,
    level: 1,
    category: "Science",
    semesters: ["S1", "S2"],
    prerequisites: ["COMP10001"],
  },
  {
    code: "COMP20003",
    name: "Algorithms & Data Structures",
    credits: 12.5,
    level: 2,
    category: "Science",
    semesters: ["S1"],
    prerequisites: ["COMP10002"],
  },
  {
    code: "COMP30023",
    name: "Computer Systems",
    credits: 25,
    level: 3,
    category: "Science",
    semesters: ["S2"],
    prerequisites: [],
  },
];

function plan(overrides: Partial<DegreePlan> = {}): DegreePlan {
  return {
    plannedCourses: [],
    enabledOptionalSemesters: [],
    allowOverload: false,
    customCourses: [],
    ...overrides,
  };
}

describe("summarizePlanForDiff", () => {
  it("reports credits, course count and both WAM values", () => {
    const summary = summarizePlanForDiff({
      id: "a",
      name: "Plan A",
      catalog,
      plan: plan({
        plannedCourses: [
          { courseCode: "COMP10001", semesterId: "Y1-S1", score: 80, gradeStatus: "actual" },
          { courseCode: "COMP30023", semesterId: "Y3-S2", score: 70, gradeStatus: "expected" },
        ],
      }),
    });
    expect(summary.totalCredits).toBe(37.5);
    expect(summary.courseCount).toBe(2);
    expect(summary.actualWam).toBeCloseTo(80, 5);
    expect(summary.projectedWam).toBeCloseTo((80 * 12.5 + 70 * 25) / 37.5, 5);
  });
});

describe("diffDegreePlans", () => {
  const planA: DegreePlan = plan({
    plannedCourses: [
      { courseCode: "COMP10001", semesterId: "Y1-S1", score: 80, gradeStatus: "actual" },
      { courseCode: "COMP10002", semesterId: "Y1-S2", score: 75, gradeStatus: "actual" },
      { courseCode: "COMP20003", semesterId: "Y2-S1", score: 70, gradeStatus: "actual" },
    ],
  });

  const planB: DegreePlan = plan({
    plannedCourses: [
      { courseCode: "COMP10001", semesterId: "Y1-S1", score: 84, gradeStatus: "actual" },
      // same subject, moved one semester later
      { courseCode: "COMP10002", semesterId: "Y2-S1", score: 75, gradeStatus: "actual" },
      { courseCode: "COMP30023", semesterId: "Y3-S2", score: 88, gradeStatus: "expected" },
    ],
  });

  const diff = diffDegreePlans(
    { id: "a", name: "Plan A", plan: planA, catalog },
    { id: "b", name: "Plan B", plan: planB, catalog }
  );

  it("computes credit and WAM deltas from B relative to A", () => {
    expect(diff.creditsDelta).toBe(12.5);
    // A actual = (80 + 75 + 70) / 3 = 75; B actual = (84 + 75) / 2 = 79.5
    expect(diff.actualWamDelta).toBeCloseTo(4.5, 5);
    expect(diff.actualWamDelta).not.toBeNull();
  });

  it("lists exclusive subjects on each side", () => {
    expect(diff.onlyInA).toEqual(["COMP20003"]);
    expect(diff.onlyInB).toEqual(["COMP30023"]);
  });

  it("reports subjects that changed semester", () => {
    expect(diff.movedCourses).toEqual([
      { courseCode: "COMP10002", fromSemesterId: "Y1-S2", toSemesterId: "Y2-S1" },
    ]);
    expect(diff.sharedCourses).toEqual(["COMP10001"]);
  });

  it("returns null deltas when one side has no actual marks", () => {
    const emptyDiff = diffDegreePlans(
      { id: "a", name: "Plan A", plan: planA, catalog },
      {
        id: "b",
        name: "Empty",
        plan: plan(),
        catalog,
      }
    );
    expect(emptyDiff.actualWamDelta).toBeNull();
    expect(emptyDiff.creditsDelta).toBe(-37.5);
    expect(emptyDiff.onlyInA.sort()).toEqual([
      "COMP10001",
      "COMP10002",
      "COMP20003",
    ]);
  });
});
