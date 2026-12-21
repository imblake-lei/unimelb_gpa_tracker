import { describe, expect, it } from "vitest";
import coursesData from "../data/courses.json";
import type { Course } from "./types";
import { createDemoDegreePlan } from "./demoPlan";
import { parseDegreePlan } from "./storage";
import { validateDegreePlan } from "./validator";
import { calculateWamSummary } from "./wam";

const catalog = coursesData as Course[];

describe("createDemoDegreePlan", () => {
  it("produces a valid 300-credit plan with zero errors and zero warnings", () => {
    const demo = createDemoDegreePlan();
    const validation = validateDegreePlan(demo.plannedCourses, catalog, {
      allowOverload: demo.allowOverload,
    });
    const wam = calculateWamSummary(demo.plannedCourses, catalog);

    expect(wam.credits.total).toBe(300);
    expect(wam.actualWam).not.toBeNull();
    expect(wam.projectedWam).not.toBeNull();
    expect(validation.isValid).toBe(true);
    expect(validation.errorCount).toBe(0);
    expect(validation.warningCount).toBe(0);
  });
});

describe("parseDegreePlan", () => {
  it("accepts a valid serialized DegreePlan and rejects invalid payloads", () => {
    const demo = createDemoDegreePlan();
    const roundTripped = parseDegreePlan(JSON.parse(JSON.stringify(demo)));
    expect(roundTripped).toEqual(demo);

    expect(parseDegreePlan(null)).toBeNull();
    expect(parseDegreePlan("invalid")).toBeNull();
    expect(parseDegreePlan({})).toBeNull();
  });
});
