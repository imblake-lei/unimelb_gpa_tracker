import type { DegreePlan } from "./types";

/**
 * Returns a complete, 100% valid 300-credit UniMelb BSc (Computing & Software Systems)
 * demo plan (0 errors, 0 warnings). First 3 semesters have Actual marks; remaining
 * 3 semesters have Expected marks so both Actual and Projected WAM are demonstrated.
 */
export function createDemoDegreePlan(): DegreePlan {
  return {
    enabledOptionalSemesters: [],
    allowOverload: false,
    customCourses: [],
    waivedCourses: [],
    waivedPrereqFor: [],
    plannedCourses: [
      // Year 1 · Sem 1 (50 pts, Actual)
      { courseCode: "COMP10001", semesterId: "Y1-S1", score: 86, gradeStatus: "actual" },
      { courseCode: "MAST10005", semesterId: "Y1-S1", score: 78, gradeStatus: "actual" },
      { courseCode: "ECON10004", semesterId: "Y1-S1", score: 81, gradeStatus: "actual" },
      { courseCode: "FNCE10002", semesterId: "Y1-S1", score: 76, gradeStatus: "actual" },

      // Year 1 · Sem 2 (50 pts, Actual)
      { courseCode: "COMP10002", semesterId: "Y1-S2", score: 84, gradeStatus: "actual" },
      { courseCode: "MAST10006", semesterId: "Y1-S2", score: 77, gradeStatus: "actual" },
      { courseCode: "MAST10007", semesterId: "Y1-S2", score: 82, gradeStatus: "actual" },
      { courseCode: "SCIE10005", semesterId: "Y1-S2", score: 100, gradeStatus: "actual" },

      // Year 2 · Sem 1 (50 pts, Actual)
      { courseCode: "COMP20007", semesterId: "Y2-S1", score: 83, gradeStatus: "actual" },
      { courseCode: "SWEN20003", semesterId: "Y2-S1", score: 85, gradeStatus: "actual" },
      { courseCode: "INFO20003", semesterId: "Y2-S1", score: 88, gradeStatus: "actual" },
      { courseCode: "MAST20004", semesterId: "Y2-S1", score: 75, gradeStatus: "actual" },

      // Year 2 · Sem 2 (50 pts, Expected)
      { courseCode: "COMP20008", semesterId: "Y2-S2", score: 84, gradeStatus: "expected" },
      { courseCode: "MAST20005", semesterId: "Y2-S2", score: 80, gradeStatus: "expected" },
      { courseCode: "MUSI20225", semesterId: "Y2-S2", score: 85, gradeStatus: "expected" },
      { courseCode: "MUSI20150", semesterId: "Y2-S2", score: 86, gradeStatus: "expected" },

      // Year 3 · Sem 1 (50 pts, Expected)
      { courseCode: "COMP30023", semesterId: "Y3-S1", score: 85, gradeStatus: "expected" },
      { courseCode: "COMP30024", semesterId: "Y3-S1", score: 86, gradeStatus: "expected" },
      { courseCode: "COMP30027", semesterId: "Y3-S1", score: 84, gradeStatus: "expected" },
      { courseCode: "INFO30005", semesterId: "Y3-S1", score: 88, gradeStatus: "expected" },

      // Year 3 · Sem 2 (50 pts, Expected)
      { courseCode: "COMP30022", semesterId: "Y3-S2", score: 87, gradeStatus: "expected" },
      { courseCode: "COMP30026", semesterId: "Y3-S2", score: 82, gradeStatus: "expected" },
      { courseCode: "SWEN30006", semesterId: "Y3-S2", score: 85, gradeStatus: "expected" },
      { courseCode: "FLTV30022", semesterId: "Y3-S2", score: 84, gradeStatus: "expected" },
    ],
  };
}
