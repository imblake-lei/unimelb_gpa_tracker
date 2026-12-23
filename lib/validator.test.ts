import { describe, expect, it } from "vitest";
import coursesData from "../data/courses.json";
import { PLACEHOLDER_COURSES } from "./placeholders";
import { formatPrerequisiteRule } from "./prerequisites";
import type { Course, PlannedCourse } from "./types";
import { getCourseDependencyChain, validateDegreePlan } from "./validator";
import { calculateWamSummary } from "./wam";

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
      ["MUSI20225", "Y2-S2"],
      ["MUSI20150", "Y2-S2"],
      // Y3-S1 (50)
      ["COMP30023", "Y3-S1"],
      ["COMP30024", "Y3-S1"],
      ["COMP30027", "Y3-S1"],
      ["INFO30005", "Y3-S1"],
      // Y3-S2 (50)
      ["COMP30022", "Y3-S2"],
      ["COMP30026", "Y3-S2"],
      ["SWEN30006", "Y3-S2"],
      ["FLTV30022", "Y3-S2"],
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
      ["FLTV10010", "Y1-Summer"], // 50 credits > 37.5 cap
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
      ["FLTV10010", "Y1-S1"],
      ["MUSI10001", "Y1-S1"], // 50 L1 Breadth > 37.5
      ["MUSI20149", "Y2-S1"],
      ["MUSI20150", "Y2-S1"],
      ["FLTV20005", "Y2-S1"], // 87.5 Total Breadth > 75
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

  it("extracts OR prerequisites and symmetric anti-requisites from complex rules", () => {
    const comp30023Chain = getCourseDependencyChain("COMP30023", catalog);
    expect(comp30023Chain.directPrerequisites).toEqual(
      expect.arrayContaining(["COMP20007", "COMP20003"])
    );
    expect(comp30023Chain.allPrerequisites).toEqual(
      expect.arrayContaining(["COMP20007", "COMP20003", "COMP10002", "COMP10001"])
    );

    const mast10005Chain = getCourseDependencyChain("MAST10005", catalog);
    expect(mast10005Chain.antirequisites).toContain("MAST10008");
  });
});

describe("V3.1 complex prerequisites (Boolean AST), co-requisites & anti-requisites", () => {
  it("evaluates anyOf (OR) prerequisites for COMP30023 (COMP20007 or COMP20003)", () => {
    // Satisfied via COMP20003 alone (alternative to COMP20007)
    const via20003 = makePlan([
      ["COMP10001", "Y1-S1"],
      ["COMP10002", "Y1-S2"],
      ["COMP20003", "Y2-S2"],
      ["COMP30023", "Y3-S1"],
    ]);
    const resPass = validateDegreePlan(via20003, catalog);
    expect(resPass.courseIssues["COMP30023"] ?? []).toHaveLength(0);

    // Neither taken -> PREREQUISITE_MISSING with readable OR message
    const neither = makePlan([["COMP30023", "Y3-S1"]]);
    const resMissing = validateDegreePlan(neither, catalog);
    const missingIssue = resMissing.courseIssues["COMP30023"]?.find(
      (i) => i.ruleId === "PREREQUISITE_MISSING"
    );
    expect(missingIssue).toBeDefined();
    expect(missingIssue?.message).toContain("COMP20007 or COMP20003");
    expect(missingIssue?.relatedCourseCodes).toEqual(["COMP20007", "COMP20003"]);

    // One branch taken in same/later semester -> PREREQUISITE_ORDER
    const wrongOrder = makePlan([
      ["COMP10001", "Y1-S1"],
      ["COMP10002", "Y1-S2"],
      ["COMP20007", "Y3-S1"],
      ["COMP30023", "Y3-S1"],
    ]);
    const resOrder = validateDegreePlan(wrongOrder, catalog);
    expect(
      resOrder.courseIssues["COMP30023"]?.some(
        (i) => i.ruleId === "PREREQUISITE_ORDER" && i.severity === "error"
      )
    ).toBe(true);
  });

  it("evaluates nested (allOf inside anyOf) rules for MAST20004", () => {
    // Path A: MAST10006 + MAST10007 -> passes
    const standardPath = makePlan([
      ["MAST10005", "Y1-S1"],
      ["MAST10006", "Y1-S2"],
      ["MAST10007", "Y1-S2"],
      ["MAST20004", "Y2-S1"],
    ]);
    expect(
      validateDegreePlan(standardPath, catalog).courseIssues["MAST20004"] ?? []
    ).toHaveLength(0);

    // Path B: MAST10008 -> MAST10009 (Accelerated Math) -> passes
    const accelPath = makePlan([
      ["MAST10008", "Y1-S1"],
      ["MAST10009", "Y1-S2"],
      ["MAST20004", "Y2-S1"],
    ]);
    expect(
      validateDegreePlan(accelPath, catalog).courseIssues["MAST20004"] ?? []
    ).toHaveLength(0);

    // Partial Path A (only MAST10006, missing MAST10007 and MAST10009) -> fails
    const partialPath = makePlan([
      ["MAST10005", "Y1-S1"],
      ["MAST10006", "Y1-S2"],
      ["MAST20004", "Y2-S1"],
    ]);
    const partialRes = validateDegreePlan(partialPath, catalog);
    expect(
      partialRes.courseIssues["MAST20004"]?.some(
        (i) => i.ruleId === "PREREQUISITE_MISSING"
      )
    ).toBe(true);
  });

  it("enforces minCredits prerequisite threshold (overall and filtered by level/category)", () => {
    // COMP30022 requires SWEN20003, INFO20003, and >= 150 prior credits
    const tooFewCredits = makePlan([
      ["COMP10001", "Y1-S1"],
      ["COMP10002", "Y1-S2"],
      ["SWEN20003", "Y2-S1"],
      ["INFO20003", "Y2-S1"],
      ["COMP30022", "Y2-S2"], // only 50 prior credits < 150
    ]);
    const res = validateDegreePlan(tooFewCredits, catalog);
    const creditIssue = res.courseIssues["COMP30022"]?.find(
      (i) => i.ruleId === "PREREQUISITE_CREDITS"
    );
    expect(creditIssue).toBeDefined();
    expect(creditIssue?.severity).toBe("error");
    expect(creditIssue?.message).toContain("at least 150 credits");
    expect(creditIssue?.message).toContain("currently 50");

    // Filtered minCredits (e.g., 25 Level 1 Breadth credits)
    const customCatalog: Course[] = [
      ...catalog,
      {
        code: "BREADTH30099",
        name: "Capstone Breadth",
        credits: 12.5,
        level: 3,
        category: "Breadth",
        semesters: ["S1", "S2"],
        prerequisites: {
          type: "minCredits",
          credits: 25,
          level: 1,
          category: "Breadth",
        },
      },
    ];

    const onlyOneL1Breadth = makePlan([
      ["ECON10004", "Y1-S1"], // 12.5 L1 Breadth
      ["COMP10001", "Y1-S1"], // 12.5 L1 Science (does not count)
      ["BREADTH30099", "Y2-S1"],
    ]);
    expect(
      validateDegreePlan(onlyOneL1Breadth, customCatalog).courseIssues[
        "BREADTH30099"
      ]?.some((i) => i.ruleId === "PREREQUISITE_CREDITS")
    ).toBe(true);

    const twoL1Breadth = makePlan([
      ["ECON10004", "Y1-S1"],
      ["FNCE10002", "Y1-S1"],
      ["BREADTH30099", "Y2-S1"],
    ]);
    expect(
      validateDegreePlan(twoL1Breadth, customCatalog).courseIssues[
        "BREADTH30099"
      ] ?? []
    ).toHaveLength(0);
  });

  it("flags anti-requisite conflicts symmetrically on both conflicting courses", () => {
    // COMP20007 and COMP20003 cannot both be credited
    const algoConflict = makePlan([
      ["COMP10001", "Y1-S1"],
      ["COMP10002", "Y1-S2"],
      ["COMP20007", "Y2-S1"],
      ["COMP20003", "Y2-S2"],
    ]);
    const res = validateDegreePlan(algoConflict, catalog);
    expect(res.isValid).toBe(false);
    expect(
      res.courseIssues["COMP20007"]?.some(
        (i) =>
          i.ruleId === "ANTIREQUISITE_CONFLICT" &&
          i.relatedCourseCodes?.includes("COMP20003")
      )
    ).toBe(true);
    expect(
      res.courseIssues["COMP20003"]?.some(
        (i) =>
          i.ruleId === "ANTIREQUISITE_CONFLICT" &&
          i.relatedCourseCodes?.includes("COMP20007")
      )
    ).toBe(true);

    // Asymmetric declaration: MAST10008 lists MAST10005, MAST10005 does not list MAST10008
    const mathConflict = makePlan([
      ["MAST10005", "Y1-S1"],
      ["MAST10008", "Y1-S1"],
    ]);
    const mathRes = validateDegreePlan(mathConflict, catalog);
    expect(
      mathRes.courseIssues["MAST10005"]?.some(
        (i) => i.ruleId === "ANTIREQUISITE_CONFLICT"
      )
    ).toBe(true);
    expect(
      mathRes.courseIssues["MAST10008"]?.some(
        (i) => i.ruleId === "ANTIREQUISITE_CONFLICT"
      )
    ).toBe(true);
  });

  it("validates co-requisites (same or earlier semester passes; missing or later fails)", () => {
    const coreqCatalog: Course[] = [
      ...catalog,
      {
        code: "COMP20099",
        name: "Concurrent Systems Lab",
        credits: 12.5,
        level: 2,
        category: "Science",
        semesters: ["S1", "S2"],
        prerequisites: [],
        corequisites: ["COMP10002"],
      },
    ];

    // Same semester -> valid
    const sameSem = makePlan([
      ["COMP10001", "Y1-S1"],
      ["COMP10002", "Y1-S2"],
      ["COMP20099", "Y1-S2"],
    ]);
    expect(
      validateDegreePlan(sameSem, coreqCatalog).courseIssues["COMP20099"] ?? []
    ).toHaveLength(0);

    // Earlier semester -> valid
    const earlierSem = makePlan([
      ["COMP10001", "Y1-S1"],
      ["COMP10002", "Y1-S2"],
      ["COMP20099", "Y2-S1"],
    ]);
    expect(
      validateDegreePlan(earlierSem, coreqCatalog).courseIssues["COMP20099"] ??
        []
    ).toHaveLength(0);

    // Missing -> COREQUISITE_MISSING error
    const missing = makePlan([["COMP20099", "Y1-S2"]]);
    expect(
      validateDegreePlan(missing, coreqCatalog).courseIssues["COMP20099"]?.some(
        (i) => i.ruleId === "COREQUISITE_MISSING" && i.severity === "error"
      )
    ).toBe(true);

    // Later semester -> COREQUISITE_ORDER error
    const laterSem = makePlan([
      ["COMP10001", "Y1-S1"],
      ["COMP20099", "Y1-S1"],
      ["COMP10002", "Y1-S2"],
    ]);
    expect(
      validateDegreePlan(laterSem, coreqCatalog).courseIssues[
        "COMP20099"
      ]?.some((i) => i.ruleId === "COREQUISITE_ORDER" && i.severity === "error")
    ).toBe(true);
  });

  it("formats prerequisite AST rules into readable expressions", () => {
    expect(formatPrerequisiteRule([])).toBe("");
    expect(formatPrerequisiteRule(["COMP10001"])).toBe("COMP10001");
    expect(formatPrerequisiteRule(["SWEN20003", "INFO20003"])).toBe(
      "SWEN20003 and INFO20003"
    );
    expect(
      formatPrerequisiteRule({
        type: "allOf",
        rules: [
          { type: "course", code: "COMP10002" },
          {
            type: "anyOf",
            rules: [
              { type: "course", code: "MAST10006" },
              { type: "course", code: "MAST10008" },
            ],
          },
        ],
      })
    ).toBe("COMP10002 and (MAST10006 or MAST10008)");
    expect(
      formatPrerequisiteRule({
        type: "anyOf",
        rules: [
          {
            type: "allOf",
            rules: [
              { type: "course", code: "MAST10006" },
              { type: "course", code: "MAST10007" },
            ],
          },
          { type: "course", code: "MAST10009" },
        ],
      })
    ).toBe("(MAST10006 and MAST10007) or MAST10009");
  });

  it("counts repeatable placeholder slots toward credits, quotas, minCredits, and optional WAM", () => {
    const fullCatalog = [...catalog, ...PLACEHOLDER_COURSES];
    const plan: PlannedCourse[] = [
      // 4 repeatable Breadth slots = 50 Breadth credits (satisfies Breadth min 50, L1 Breadth 25 <= 37.5)
      { id: "BREADTH-L1#1", courseCode: "BREADTH-L1", semesterId: "Y1-S1", score: 80, gradeStatus: "expected" },
      { id: "BREADTH-L1#2", courseCode: "BREADTH-L1", semesterId: "Y1-Summer", score: null, gradeStatus: "expected" },
      { id: "BREADTH-L2#1", courseCode: "BREADTH-L2", semesterId: "Y2-S1", score: null, gradeStatus: "expected" },
      { id: "BREADTH-L2#2", courseCode: "BREADTH-L2", semesterId: "Y2-S2", score: null, gradeStatus: "expected" },
      // 6 Level 3 Science slots = 75 L3 Science credits (satisfies L3 min 75 and L3 Science min 50)
      { id: "SCIENCE-L3#1", courseCode: "SCIENCE-L3", semesterId: "Y3-S1", score: 90, gradeStatus: "expected" },
      { id: "SCIENCE-L3#2", courseCode: "SCIENCE-L3", semesterId: "Y3-S1", score: null, gradeStatus: "expected" },
      { id: "SCIENCE-L3#3", courseCode: "SCIENCE-L3", semesterId: "Y3-S1", score: null, gradeStatus: "expected" },
      { id: "SCIENCE-L3#4", courseCode: "SCIENCE-L3", semesterId: "Y3-S1", score: null, gradeStatus: "expected" },
      { id: "SCIENCE-L3#5", courseCode: "SCIENCE-L3", semesterId: "Y3-S2", score: null, gradeStatus: "expected" },
      { id: "SCIENCE-L3#6", courseCode: "SCIENCE-L3", semesterId: "Y3-S2", score: null, gradeStatus: "expected" },
    ];

    const validation = validateDegreePlan(plan, fullCatalog);
    expect(validation.isValid).toBe(true);
    expect(validation.errorCount).toBe(0);
    // Only the CS Major Core warning should remain (no TERM_NOT_OFFERED or credit/breadth warnings)
    expect(
      validation.issues.every((i) => i.ruleId === "CS_MAJOR_CORE_UNMET")
    ).toBe(true);

    const wam = calculateWamSummary(plan, fullCatalog);
    expect(wam.credits.total).toBe(125);
    expect(wam.credits.breadth).toBe(50);
    expect(wam.credits.level1Breadth).toBe(25);
    expect(wam.credits.level3Science).toBe(75);
    // Only the two scored placeholders (80 and 90, 12.5 pts each) contribute to Projected WAM
    expect(wam.projectedGradedCredits).toBe(25);
    expect(wam.projectedWam).toBe(85);
    expect(wam.actualWam).toBeNull();
  });

  it("allows waiving prerequisites via prior study (waivedCourses) or per-course waiver (waivedPrereqFor)", () => {
    // Student did VCE Specialist Maths -> takes MAST10006 and MAST10007 directly without MAST10005
    const directMath = makePlan([
      ["MAST10006", "Y1-S1"],
      ["MAST10007", "Y1-S1"],
    ]);

    const withoutWaiver = validateDegreePlan(directMath, catalog);
    expect(withoutWaiver.courseIssues["MAST10006"]?.length).toBeGreaterThan(0);
    expect(withoutWaiver.courseIssues["MAST10007"]?.length).toBeGreaterThan(0);

    const withPriorStudyWaiver = validateDegreePlan(directMath, catalog, {
      waivedCourses: ["MAST10005"],
    });
    expect(withPriorStudyWaiver.courseIssues["MAST10006"] ?? []).toHaveLength(0);
    expect(withPriorStudyWaiver.courseIssues["MAST10007"] ?? []).toHaveLength(0);

    // Per-course waiver clears complex rules (e.g. COMP30022 minCredits + prereqs)
    const earlyCapstone = makePlan([["COMP30022", "Y2-S2"]]);
    expect(
      validateDegreePlan(earlyCapstone, catalog).courseIssues["COMP30022"]
        ?.length
    ).toBeGreaterThan(0);
    expect(
      validateDegreePlan(earlyCapstone, catalog, {
        waivedPrereqFor: ["COMP30022"],
      }).courseIssues["COMP30022"] ?? []
    ).toHaveLength(0);
  });

  it("tracks the 4 mandatory CS Major Level 3 Core subjects for graduation", () => {
    // Only 2 of 4 CS Major Core subjects planned -> warns with missing 2
    const partialCore = makePlan([
      ["COMP30023", "Y3-S1"],
      ["SWEN30006", "Y3-S1"],
    ]);
    const partialRes = validateDegreePlan(partialCore, catalog);
    const coreIssue = partialRes.degreeIssues.find(
      (i) => i.ruleId === "CS_MAJOR_CORE_UNMET"
    );
    expect(coreIssue).toBeDefined();
    expect(coreIssue?.severity).toBe("warning");
    expect(coreIssue?.relatedCourseCodes).toEqual(
      expect.arrayContaining(["COMP30022", "COMP30026"])
    );
    expect(coreIssue?.message).toContain("2/4");

    // All 4 CS Major Core subjects planned -> clears CS_MAJOR_CORE_UNMET
    const allFourCore = makePlan([
      ["COMP30023", "Y3-S1"],
      ["SWEN30006", "Y3-S1"],
      ["COMP30026", "Y3-S2"],
      ["COMP30022", "Y3-S2"],
    ]);
    const fullRes = validateDegreePlan(allFourCore, catalog);
    expect(
      fullRes.degreeIssues.some((i) => i.ruleId === "CS_MAJOR_CORE_UNMET")
    ).toBe(false);
  });

  it("flags total degree credits exceeding 300 as TOTAL_CREDITS_MAX_EXCEEDED error", () => {
    const fullCatalog = [...catalog, ...PLACEHOLDER_COURSES];
    // 25 courses = 312.5 credits > 300 UniMelb BSc maximum
    const over300Plan: PlannedCourse[] = Array.from({ length: 25 }, (_, i) => ({
      id: `SCIENCE-L2#${i + 1}`,
      courseCode: "SCIENCE-L2",
      semesterId: i < 20 ? `Y${Math.floor(i / 8) + 1}-S${((Math.floor(i / 4)) % 2) + 1}` : "Y3-S2",
      score: null,
      gradeStatus: "expected",
    }));

    const result = validateDegreePlan(over300Plan, fullCatalog, {
      allowOverload: true,
    });
    expect(result.isValid).toBe(false);
    expect(
      result.degreeIssues.some(
        (i) =>
          i.ruleId === "TOTAL_CREDITS_MAX_EXCEEDED" && i.severity === "error"
      )
    ).toBe(true);
  });

  it("blocks downstream prerequisites when a prerequisite course is failed (< 50) and supports zh locale messages", () => {
    const failedPlan: PlannedCourse[] = [
      { courseCode: "COMP10001", semesterId: "Y1-S1", score: 42, gradeStatus: "actual" },
      { courseCode: "COMP10002", semesterId: "Y1-S2", score: null, gradeStatus: "actual" },
    ];
    const enRes = validateDegreePlan(failedPlan, catalog);
    expect(
      enRes.courseIssues["COMP10002"]?.some(
        (i) => i.ruleId === "PREREQUISITE_MISSING" && i.message.includes("failed")
      )
    ).toBe(true);

    const zhRes = validateDegreePlan(failedPlan, catalog, { locale: "zh" });
    expect(
      zhRes.courseIssues["COMP10002"]?.some(
        (i) => i.ruleId === "PREREQUISITE_MISSING" && i.message.includes("未及格")
      )
    ).toBe(true);
  });
});
