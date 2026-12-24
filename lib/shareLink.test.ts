import { describe, expect, it } from "vitest";
import {
  buildShareUrl,
  decodeSharedPlan,
  encodeSharedPlan,
  extractShareTokenFromSearch,
} from "./shareLink";
import type { DegreePlan } from "./types";

const SAMPLE_PLAN: DegreePlan = {
  plannedCourses: [
    {
      courseCode: "COMP10001",
      semesterId: "Y1-S1",
      score: 88,
      gradeStatus: "actual",
      note: "期末注意算法题",
    },
    {
      courseCode: "COMP10002",
      semesterId: "Y1-S2",
      score: 84,
      gradeStatus: "expected",
    },
    {
      id: "ph-1",
      courseCode: "BREADTH-L1",
      semesterId: "Y1-S1",
      score: null,
      gradeStatus: "expected",
    },
  ],
  enabledOptionalSemesters: ["Y1-Summer"],
  allowOverload: true,
  customCourses: [],
  waivedCourses: ["MAST10005"],
  waivedPrereqFor: [],
  semesterPressure: { "Y1-S1": "moderate", "Y1-S2": "heavy" },
};

describe("shareLink codec", () => {
  it("round-trips a plan including UTF-8 names, scores, notes, and pressure tags", () => {
    const token = encodeSharedPlan("冲刺 H1 主方案", SAMPLE_PLAN);
    const decoded = decodeSharedPlan(token);

    expect(decoded).not.toBeNull();
    expect(decoded?.name).toBe("冲刺 H1 主方案");
    expect(decoded?.hideScores).toBe(false);
    expect(decoded?.plan.allowOverload).toBe(true);
    expect(decoded?.plan.enabledOptionalSemesters).toEqual(["Y1-Summer"]);
    expect(decoded?.plan.waivedCourses).toEqual(["MAST10005"]);
    expect(decoded?.plan.semesterPressure).toEqual({
      "Y1-S1": "moderate",
      "Y1-S2": "heavy",
    });
    expect(decoded?.plan.plannedCourses).toEqual(SAMPLE_PLAN.plannedCourses);
  });

  it("strips all scores when hideScores is enabled", () => {
    const token = encodeSharedPlan("Public Plan", SAMPLE_PLAN, {
      hideScores: true,
    });
    const decoded = decodeSharedPlan(token);

    expect(decoded?.hideScores).toBe(true);
    expect(decoded?.plan.plannedCourses.every((c) => c.score === null)).toBe(
      true
    );
  });

  it("returns null safely on malformed or empty tokens", () => {
    expect(decodeSharedPlan("")).toBeNull();
    expect(decodeSharedPlan("not-valid-base64!!!")).toBeNull();
    expect(decodeSharedPlan("e30")).toBeNull(); // "{}"
  });

  it("builds and extracts ?share= URLs cleanly", () => {
    const token = encodeSharedPlan("Main Plan", SAMPLE_PLAN);
    const url = buildShareUrl(
      "https://imblake-lei.github.io/unimelb_gpa_tracker/",
      token
    );
    expect(url).toContain("?share=");
    const parsed = new URL(url);
    expect(extractShareTokenFromSearch(parsed.search)).toBe(token);
  });
});
