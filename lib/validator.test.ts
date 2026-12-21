import { describe, expect, it } from "vitest";
import coursesData from "../data/courses.json";
import type { Course, PlannedCourse } from "./types";
import { getCourseDependencyChain, validateDegreePlan } from "./validator";

const catalog = coursesData as Course[];

function makePlan(
  entries: Array<[courseCode: string, semesterId: string]>
): PlannedCourse[] {
  return entries.map(([courseCode, semesterId]) => ({
    courseCode,
    semesterId,
    score: null,
    gradeStatus: "expected",
  }));
}

describe("validateDegreePlan", () => {
  it("returns clean valid result when plan is empty", () => {
    const result = validateDegreePlan([], catalog);
    expect(result.isValid).toBe(true);
    expect(result.errorCount).toBe(0);
    expect(result.warningCount).toBe(0);
    expect(result.issues).toHaveLength(0);
  });

  it("passes a complete valid degree plan with zero errors and zero warnings", () => {
    // 24 courses = 300 credits:
    // L1: 8 courses (100 credits <= 125), including 2 L1 Breadth (25 <= 37.5)
    // L2: 8 courses (100 credits), including 2 L2 Breadth (25)
    // L3: 8 courses (100 credits >= 75), including 7 L3 Science (87.5 >= 50) and 1 L3 Breadth (12.5)
    // Total Breadth: 5 courses = 62.5 credits (within 50-75)
    const validPlan = makePlan([
      // Y1-S1 (50)
      ["COMP10001", "Y1-S1"],
      ["MAST10005", "Y1-S1"],
      ["ECON10004", "Y1-S1"],
      ["FNCE10002", "Y1-S1"],
      // Y1-S2 (50)
      ["COMP10002", "Y1-S2"],
      ["MAST10006", "Y1-S2"],
      ["MAST10007", "Y1-S2"],
      ["SCIE10005", "Y1-S2"],
      // Y2-S1 (50)
      ["COMP20007", "Y2-S1"],
      ["SWEN20003", "Y2-S1"],
      ["INFO20003", "Y2-S1"],
      ["MAST20004", "Y2-S1"],
      // Y2-S2 (50)
      ["COMP20008", "Y2-S2"],
      ["MAST20005", "Y2-S2"],
      ["FNCE20005", "Y2-S2"],
      ["MGMT20001", "Y2-S2"],
      // Y3-S1 (50)
      ["COMP30023", "Y3-S1"],
      ["COMP30024", "Y3-S1"],
      ["COMP30027", "Y3-S1"],
      ["INFO30005", "Y3-S1"],
      // Y3-S2 (50)
      ["COMP30022", "Y3-S2"],
      ["COMP30026", "Y3-S2"],
      ["SWEN30006", "Y3-S2"],
      ["FNCE30001", "Y3-S2"],
    ]);

    const result = validateDegreePlan(validPlan, catalog);
    expect(result.isValid).toBe(true);
    expect(result.errorCount).toBe(0);
    expect(result.warningCount).toBe(0);
    expect(result.issues).toHaveLength(0);
  });

  it("flags standard semester overload as error when allowOverload is false", () => {
    const plan = makePlan([
      ["COMP10001", "Y1-S1"],
      ["MAST10005", "Y1-S1"],
      ["PHYC10003", "Y1-S1"],
      ["SCIE10005", "Y1-S1"],
      ["ECON10004", "Y1-S1"], // 62.5 credits
    ]);

    const result = validateDegreePlan(plan, catalog, { allowOverload: false });
    const overloadIssues = result.semesterIssues["Y1-S1"] ?? [];
    expect(result.isValid).toBe(false);
    expect(overloadIssues).toHaveLength(1);
    expect(overloadIssues[0].ruleId).toBe("SEMESTER_OVERLOAD");
    expect(overloadIssues[0].severity).toBe("error");
  });

  it("downgrades 62.5-credit standard semester to warning when allowOverload is true, but errors at 75 credits", () => {
    const fiveCourses = makePlan([
      ["COMP10001", "Y1-S1"],
      ["MAST10005", "Y1-S1"],
      ["PHYC10003", "Y1-S1"],
      ["SCIE10005", "Y1-S1"],
      ["ECON10004", "Y1-S1"], // 62.5 credits
    ]);

    const allowedResult = validateDegreePlan(fiveCourses, catalog, {
      allowOverload: true,
    });
    expect(allowedResult.semesterIssues["Y1-S1"]?.[0].severity).toBe("warning");
    expect(allowedResult.errorCount).toBe(0);

    const sixCourses = makePlan([
      ["COMP10001", "Y1-S1"],
      ["MAST10005", "Y1-S1"],
      ["PHYC10003", "Y1-S1"],
      ["SCIE10005", "Y1-S1"],
      ["ECON10004", "Y1-S1"],
      ["FNCE10002", "Y1-S1"], // 75 credits > 62.5 overload cap
    ]);

    const exceededResult = validateDegreePlan(sixCourses, catalog, {
      allowOverload: true,
    });
    expect(exceededResult.semesterIssues["Y1-S1"]?.[0].severity).toBe("error");
    expect(exceededResult.isValid).toBe(false);
  });

  it("enforces 25-credit default and 37.5-credit overload cap for Summer/Winter terms", () => {
    const threeSummerCourses = makePlan([
      ["COMP10001", "Y1-Summer"],
      ["ECON10004", "Y1-Summer"],
      ["FNCE10002", "Y1-Summer"], // 37.5 credits
    ]);

    const withoutOverload = validateDegreePlan(threeSummerCourses, catalog, {
      allowOverload: false,
    });
    expect(withoutOverload.semesterIssues["Y1-Summer"]?.[0].severity).toBe(
      "error"
    );

    const withOverload = validateDegreePlan(threeSummerCourses, catalog, {
      allowOverload: true,
    });
    expect(withOverload.semesterIssues["Y1-Summer"]?.[0].severity).toBe(
      "warning"
    );

    const fourSummerCourses = makePlan([
      ["COMP10001", "Y1-Summer"],
      ["ECON10004", "Y1-Summer"],
      ["FNCE10002", "Y1-Summer"],
      ["BLAW10001", "Y1-Summer"], // 50 credits > 37.5 cap
    ]);
    const overCap = validateDegreePlan(fourSummerCourses, catalog, {
      allowOverload: true,
    });
    expect(overCap.semesterIssues["Y1-Summer"]?.[0].severity).toBe("error");
  });

  it("flags missing prerequisite as an error on the dependent course", () => {
    const plan = makePlan([["COMP10002", "Y1-S2"]]); // missing COMP10001
    const result = validateDegreePlan(plan, catalog);

    const issues = result.courseIssues["COMP10002"] ?? [];
    expect(result.isValid).toBe(false);
    expect(issues.some((i) => i.ruleId === "PREREQUISITE_MISSING")).toBe(true);
    expect(issues[0].relatedCourseCodes).toEqual(["COMP10001"]);
  });

  it("flags prerequisite taken in the same or later semester as an order error", () => {
    // Same semester
    const sameSemester = makePlan([
      ["COMP10001", "Y1-S1"],
      ["COMP10002", "Y1-S1"],
    ]);
    const sameRes = validateDegreePlan(sameSemester, catalog);
    expect(
      sameRes.courseIssues["COMP10002"]?.some(
        (i) => i.ruleId === "PREREQUISITE_ORDER" && i.severity === "error"
      )
    ).toBe(true);

    // Later semester
    const laterSemester = makePlan([
      ["COMP10002", "Y1-S1"],
      ["COMP10001", "Y1-S2"],
    ]);
    const laterRes = validateDegreePlan(laterSemester, catalog);
    expect(
      laterRes.courseIssues["COMP10002"]?.some(
        (i) => i.ruleId === "PREREQUISITE_ORDER" && i.severity === "error"
      )
    ).toBe(true);
  });

  it("warns when a course is placed in a term where it is not offered", () => {
    // COMP20007 is offered only in S1
    const plan = makePlan([
      ["COMP10001", "Y1-S1"],
      ["COMP10002", "Y1-S2"],
      ["COMP20007", "Y2-S2"],
    ]);
    const result = validateDegreePlan(plan, catalog);
    const termIssue = result.courseIssues["COMP20007"]?.find(
      (i) => i.ruleId === "TERM_NOT_OFFERED"
    );
    expect(termIssue).toBeDefined();
    expect(termIssue?.severity).toBe("warning");
  });

  it("flags Level 1 credits exceeding 125 as error, and unmet Level 3 minimums as warnings", () => {
    // 11 Level 1 courses = 137.5 credits > 125
    const plan = makePlan([
      ["COMP10001", "Y1-S1"],
      ["MAST10005", "Y1-S1"],
      ["MAST10008", "Y1-S1"],
      ["PHYC10003", "Y1-S1"],
      ["COMP10002", "Y1-S2"],
      ["MAST10006", "Y1-S2"],
      ["MAST10007", "Y1-S2"],
      ["MAST10009", "Y1-S2"],
      ["MAST10010", "Y2-S2"],
      ["SCIE10005", "Y2-S1"],
      ["ECON10004", "Y2-S1"],
    ]);
    const result = validateDegreePlan(plan, catalog);

    expect(
      result.degreeIssues.some(
        (i) => i.ruleId === "LEVEL1_MAX_EXCEEDED" && i.severity === "error"
      )
    ).toBe(true);
    expect(
      result.degreeIssues.some(
        (i) => i.ruleId === "LEVEL3_MIN_UNMET" && i.severity === "warning"
      )
    ).toBe(true);
    expect(
      result.degreeIssues.some(
        (i) =>
          i.ruleId === "LEVEL3_SCIENCE_MIN_UNMET" && i.severity === "warning"
      )
    ).toBe(true);
  });

  it("enforces Breadth quota (50-75 total, max 37.5 Level 1 Breadth)", () => {
    // 4 Level 1 Breadth courses (add a custom 4th L1 Breadth) + 3 upper Breadth = 87.5 Breadth (> 75) and 50 L1 Breadth (> 37.5)
    const extraCatalog: Course[] = [
      ...catalog,
      {
        code: "MUSI10001",
        name: "Music Psychology",
        credits: 12.5,
        level: 1,
        category: "Breadth",
        semesters: ["S1", "S2"],
        prerequisites: [],
      },
    ];

    const overBreadthPlan = makePlan([
      ["ECON10004", "Y1-S1"],
      ["FNCE10002", "Y1-S1"],
      ["BLAW10001", "Y1-S1"],
      ["MUSI10001", "Y1-S1"], // 50 L1 Breadth > 37.5
      ["ECON20002", "Y2-S1"],
      ["FNCE20005", "Y2-S1"],
      ["MGMT20001", "Y2-S1"], // 87.5 Total Breadth > 75
    ]);

    const result = validateDegreePlan(overBreadthPlan, extraCatalog);
    expect(
      result.degreeIssues.some(
        (i) => i.ruleId === "BREADTH_MAX_EXCEEDED" && i.severity === "error"
      )
    ).toBe(true);
    expect(
      result.degreeIssues.some(
        (i) =>
          i.ruleId === "LEVEL1_BREADTH_MAX_EXCEEDED" && i.severity === "error"
      )
    ).toBe(true);

    // Under-breadth warning (< 50)
    const underBreadthPlan = makePlan([["ECON10004", "Y1-S1"]]);
    const underRes = validateDegreePlan(underBreadthPlan, catalog);
    expect(
      underRes.degreeIssues.some(
        (i) => i.ruleId === "BREADTH_MIN_UNMET" && i.severity === "warning"
      )
    ).toBe(true);
  });
});

describe("getCourseDependencyChain", () => {
  it("computes direct and transitive prerequisites and unlocks accurately", () => {
    const chain = getCourseDependencyChain("COMP20007", catalog);
    expect(chain.directPrerequisites).toEqual(["COMP10002"]);
    expect(chain.allPrerequisites).toEqual(["COMP10002", "COMP10001"]);
    expect(chain.directUnlocks).toContain("COMP30023");
    expect(chain.directUnlocks).toContain("COMP30024");
    expect(chain.allUnlocks).toContain("COMP30023");
    expect(chain.allUnlocks).toContain("COMP30024");
  });

  it("handles cyclic custom prerequisites without infinite loops", () => {
    const cyclicCatalog: Course[] = [
      {
        code: "TEST10001",
        name: "Cycle A",
        credits: 12.5,
        level: 1,
        category: "Science",
        semesters: ["S1"],
        prerequisites: ["TEST10002"],
      },
      {
        code: "TEST10002",
        name: "Cycle B",
        credits: 12.5,
        level: 1,
        category: "Science",
        semesters: ["S2"],
        prerequisites: ["TEST10001"],
      },
    ];

    const chain = getCourseDependencyChain("TEST10001", cyclicCatalog);
    expect(chain.allPrerequisites).toEqual(["TEST10002"]);
    expect(chain.allUnlocks).toEqual(["TEST10002"]);
  });
});
