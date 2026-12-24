import { describe, expect, it } from "vitest";
import { parseDegreePlan, parseWorkspace } from "./storage";
import {
  NOTE_MAX_LENGTH,
  nextSemesterPressure,
  normalizeNote,
  sanitizeSemesterPressure,
} from "./planMeta";

const basePlan = {
  plannedCourses: [
    {
      courseCode: "COMP10001",
      semesterId: "Y1-S1",
      score: 78,
      gradeStatus: "actual",
    },
  ],
  enabledOptionalSemesters: [],
  allowOverload: false,
  customCourses: [],
};

describe("parseDegreePlan — note & semesterPressure compatibility", () => {
  it("preserves per-course notes and per-semester pressure", () => {
    const parsed = parseDegreePlan({
      ...basePlan,
      plannedCourses: [
        {
          ...basePlan.plannedCourses[0],
          note: "  Swap if MAST20006 clashes  ",
        },
      ],
      semesterPressure: { "Y1-S1": "moderate", "Y2-S1": "heavy" },
    });

    expect(parsed).not.toBeNull();
    expect(parsed!.plannedCourses[0].note).toBe("Swap if MAST20006 clashes");
    expect(parsed!.semesterPressure).toEqual({
      "Y1-S1": "moderate",
      "Y2-S1": "heavy",
    });
  });

  it("loads legacy plans without the new fields unchanged", () => {
    const parsed = parseDegreePlan(basePlan);
    expect(parsed).not.toBeNull();
    expect(parsed!.plannedCourses[0].note).toBeUndefined();
    expect(parsed!.semesterPressure).toBeUndefined();
    expect("semesterPressure" in parsed!).toBe(false);
  });

  it("drops blank notes instead of storing empty strings", () => {
    const parsed = parseDegreePlan({
      ...basePlan,
      plannedCourses: [{ ...basePlan.plannedCourses[0], note: "   " }],
    });
    expect(parsed!.plannedCourses[0].note).toBeUndefined();
  });

  it("caps very long notes", () => {
    const parsed = parseDegreePlan({
      ...basePlan,
      plannedCourses: [
        { ...basePlan.plannedCourses[0], note: "x".repeat(NOTE_MAX_LENGTH + 50) },
      ],
    });
    expect(parsed!.plannedCourses[0].note).toHaveLength(NOTE_MAX_LENGTH);
  });

  it("rejects non-string notes and sanitises invalid pressure values", () => {
    const parsed = parseDegreePlan({
      ...basePlan,
      plannedCourses: [{ ...basePlan.plannedCourses[0], note: 42 }],
      semesterPressure: {
        "Y1-S1": "heavy",
        "Y2-S1": "brutal",
        "Y3-S1": null,
        "": "light",
      },
    });
    // Invalid note invalidates only that planned course (same rule as other fields)
    expect(parsed!.plannedCourses).toHaveLength(0);
    expect(parsed!.semesterPressure).toEqual({ "Y1-S1": "heavy" });
  });

  it("omits semesterPressure entirely when nothing valid remains", () => {
    const parsed = parseDegreePlan({
      ...basePlan,
      semesterPressure: ["not", "a", "record"],
    });
    expect(parsed!.semesterPressure).toBeUndefined();
    expect("semesterPressure" in parsed!).toBe(false);
  });
});

describe("parseWorkspace — V3 multi-plan round trip", () => {
  it("keeps notes and pressure on every plan after a JSON round trip", () => {
    const workspace = {
      version: 3,
      activePlanId: "plan-1",
      plans: [
        {
          id: "plan-1",
          name: "Main Plan",
          plan: {
            ...basePlan,
            plannedCourses: [
              { ...basePlan.plannedCourses[0], note: "Keep this note" },
            ],
            semesterPressure: { "Y1-S1": "light" },
          },
        },
      ],
    };

    const roundTripped: unknown = JSON.parse(JSON.stringify(workspace));
    const parsed = parseWorkspace(roundTripped);
    expect(parsed).not.toBeNull();
    expect(parsed!.plans[0].plan.plannedCourses[0].note).toBe("Keep this note");
    expect(parsed!.plans[0].plan.semesterPressure).toEqual({ "Y1-S1": "light" });
  });

  it("migrates a legacy single V2 plan payload", () => {
    const parsed = parseWorkspace(basePlan);
    expect(parsed).not.toBeNull();
    expect(parsed!.plans).toHaveLength(1);
    expect(parsed!.plans[0].plan.semesterPressure).toBeUndefined();
  });
});

describe("planMeta helpers", () => {
  it("cycles pressure markers and returns to unset", () => {
    expect(nextSemesterPressure(undefined)).toBe("light");
    expect(nextSemesterPressure("light")).toBe("moderate");
    expect(nextSemesterPressure("moderate")).toBe("heavy");
    expect(nextSemesterPressure("heavy")).toBeUndefined();
  });

  it("normalizes notes", () => {
    expect(normalizeNote("  hi  ")).toBe("hi");
    expect(normalizeNote("   ")).toBeUndefined();
    expect(normalizeNote(undefined)).toBeUndefined();
    expect(normalizeNote("y".repeat(NOTE_MAX_LENGTH + 5))).toHaveLength(
      NOTE_MAX_LENGTH
    );
  });

  it("sanitizes pressure maps", () => {
    expect(sanitizeSemesterPressure(undefined)).toBeUndefined();
    expect(sanitizeSemesterPressure({ "Y1-S1": "nope" })).toBeUndefined();
    expect(sanitizeSemesterPressure({ "Y1-S1": "light" })).toEqual({
      "Y1-S1": "light",
    });
  });
});
