import { describe, expect, it } from "vitest";
import coursesData from "../data/courses.json";
import type { Course, PlannedCourse } from "./types";
import { calculateWamForecast } from "./wamForecast";

const catalog = coursesData as Course[];

describe("calculateWamForecast", () => {
  it("projects a higher graduation WAM when semester trend is upward and CS share rises", () => {
    // Student had a rough Y1-S1 (avg ~68, dragged by Breadth 67) then jumped in Y1-S2 (avg ~80.25)
    // Remaining Year 2-3 courses are mostly CS (ungraded)
    const plan: PlannedCourse[] = [
      // Y1-S1 (Actual, plus Pass/Fail SCIE10005)
      { courseCode: "SCIE10005", semesterId: "Y1-S1", score: 100, gradeStatus: "actual" },
      { courseCode: "COMP10001", semesterId: "Y1-S1", score: 74, gradeStatus: "actual" },
      { courseCode: "MAST10006", semesterId: "Y1-S1", score: 65, gradeStatus: "actual" },
      { courseCode: "CMCE10002", semesterId: "Y1-S1", score: 65, gradeStatus: "actual" },
      // Y1-S2 (Actual, strong improvement, especially in CS)
      { courseCode: "COMP10002", semesterId: "Y1-S2", score: 88, gradeStatus: "actual" },
      { courseCode: "MAST10007", semesterId: "Y1-S2", score: 80, gradeStatus: "actual" },
      { courseCode: "MAST10010", semesterId: "Y1-S2", score: 80, gradeStatus: "actual" },
      { courseCode: "FNCE10002", semesterId: "Y1-S2", score: 73, gradeStatus: "actual" },
      // Year 2-3 ungraded (heavily CS)
      { courseCode: "COMP20007", semesterId: "Y2-S1", score: null, gradeStatus: "expected" },
      { courseCode: "SWEN20003", semesterId: "Y2-S1", score: null, gradeStatus: "expected" },
      { courseCode: "INFO20003", semesterId: "Y2-S1", score: null, gradeStatus: "expected" },
      { courseCode: "COMP20008", semesterId: "Y2-S2", score: null, gradeStatus: "expected" },
      { courseCode: "COMP30023", semesterId: "Y3-S1", score: null, gradeStatus: "expected" },
      { courseCode: "SWEN30006", semesterId: "Y3-S1", score: null, gradeStatus: "expected" },
      { courseCode: "COMP30026", semesterId: "Y3-S2", score: null, gradeStatus: "expected" },
      { courseCode: "COMP30022", semesterId: "Y3-S2", score: null, gradeStatus: "expected" },
    ];

    const balanced = calculateWamForecast(plan, catalog, "balanced");
    const conservative = calculateWamForecast(plan, catalog, "conservative");
    const optimistic = calculateWamForecast(plan, catalog, "optimistic");

    // Actual WAM excludes SCIE10005: (74+65+65+88+80+80+73)/7 = 525/7 = 75.0
    expect(balanced.actualWam).toBeCloseTo(75.0, 2);
    expect(balanced.actualGradedCredits).toBe(87.5);
    expect(balanced.modelPredictedCredits).toBe(100);
    expect(balanced.hasModelPredictions).toBe(true);
    expect(balanced.trendDirection).toBe("up");
    expect(balanced.trendSlopePerSemester).toBeGreaterThan(0);

    // Projected WAM must be meaningfully above Actual WAM (75.0) due to upward trend + high CS share
    expect(balanced.projectedWam!).toBeGreaterThan(78.5);
    expect(balanced.deltaFromActual!).toBeGreaterThan(3.5);
    expect(balanced.rangeLow!).toBeLessThan(balanced.projectedWam!);
    expect(balanced.rangeHigh!).toBeGreaterThan(balanced.projectedWam!);

    // Scenario monotonicity: conservative < balanced < optimistic
    expect(conservative.projectedWam!).toBeLessThan(balanced.projectedWam!);
    expect(optimistic.projectedWam!).toBeGreaterThan(balanced.projectedWam!);

    // CS track predicted avg should exceed Breadth track predicted avg
    const csTrack = balanced.trackStats.find((s) => s.track === "cs")!;
    const breadthTrack = balanced.trackStats.find((s) => s.track === "breadth")!;
    expect(csTrack.predictedAvg).toBeGreaterThan(breadthTrack.predictedAvg);
  });

  it("captures pure subject-mix shift even with a single completed semester (no trend yet)", () => {
    // Only Y1-S1 graded: CS = 90, Math = 88, Breadth = 62 -> Actual WAM = 80.0
    // Remaining 4 courses are all CS -> Projected WAM should rise above 80.0!
    const plan: PlannedCourse[] = [
      { courseCode: "COMP10001", semesterId: "Y1-S1", score: 90, gradeStatus: "actual" },
      { courseCode: "MAST10006", semesterId: "Y1-S1", score: 88, gradeStatus: "actual" },
      { courseCode: "ECON10004", semesterId: "Y1-S1", score: 62, gradeStatus: "actual" },
      // Upcoming CS courses (ungraded)
      { courseCode: "COMP10002", semesterId: "Y1-S2", score: null, gradeStatus: "expected" },
      { courseCode: "COMP20007", semesterId: "Y2-S1", score: null, gradeStatus: "expected" },
      { courseCode: "SWEN20003", semesterId: "Y2-S1", score: null, gradeStatus: "expected" },
      { courseCode: "COMP30023", semesterId: "Y3-S1", score: null, gradeStatus: "expected" },
    ];

    const result = calculateWamForecast(plan, catalog, "balanced");
    expect(result.actualWam).toBeCloseTo(80.0, 2);
    expect(result.trendSlopePerSemester).toBe(0);
    expect(result.mixEffectPoints).toBeGreaterThan(1.5);
    expect(result.projectedWam!).toBeGreaterThan(81.5);
  });

  it("preserves explicit manual expected marks without overwriting them", () => {
    const plan: PlannedCourse[] = [
      { courseCode: "COMP10001", semesterId: "Y1-S1", score: 70, gradeStatus: "actual" },
      { courseCode: "COMP10002", semesterId: "Y1-S2", score: 90, gradeStatus: "expected" },
    ];

    const result = calculateWamForecast(plan, catalog, "balanced");
    expect(result.hasModelPredictions).toBe(false);
    expect(result.manualExpectedCredits).toBe(12.5);
    expect(result.projectedWam).toBeCloseTo(80.0, 2);
  });

  it("returns clean empty/manual-only forecast when no actual marks exist", () => {
    const plan: PlannedCourse[] = [
      { courseCode: "COMP10001", semesterId: "Y1-S1", score: 85, gradeStatus: "expected" },
      { courseCode: "COMP10002", semesterId: "Y1-S2", score: null, gradeStatus: "expected" },
    ];

    const result = calculateWamForecast(plan, catalog, "balanced");
    expect(result.actualWam).toBeNull();
    expect(result.hasModelPredictions).toBe(false);
    expect(result.projectedWam).toBeCloseTo(85.0, 2);
  });
});
