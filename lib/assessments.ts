import type { AssessmentItem } from "./types";

export type AssessmentGradeCode =
  | "H1"
  | "H2A"
  | "H2B"
  | "H3"
  | "P"
  | "NH"
  | "N";

export type TargetStatus = "achieved" | "needed" | "impossible";

export interface TargetRequirement {
  label: string;
  targetTotal: number;
  status: TargetStatus;
  /** Minimum average % needed across remaining ungraded weight (0-100), or null if achieved/impossible. */
  requiredPercent: number | null;
  /** Effective minimum % after applying any ungraded Hurdle floor (relevant for Pass). */
  effectivePercent: number | null;
  hurdleBinding: boolean;
}

export interface AssessmentSummary {
  totalWeight: number;
  isWeightValid: boolean;
  completedWeight: number;
  remainingWeight: number;
  /** Locked-in weighted points earned so far (out of 100). */
  earnedPoints: number;
  /** Average percentage across completed items so far, or null if none graded. */
  currentAverage: number | null;
  /** Final weighted total (out of 100) once all items are graded, else null. */
  finalTotalScore: number | null;
  /** Live score suitable for feeding back into Projected WAM (final total if complete, else current average). */
  liveProjectedScore: number | null;
  failedHurdles: AssessmentItem[];
  ungradedHurdles: AssessmentItem[];
  /** True when total >= 50 but a graded Hurdle item fell below its threshold (UniMelb NH). */
  isTechnicalFail: boolean;
  grade: AssessmentGradeCode | null;
  targets: TargetRequirement[];
}

export type AssessmentPresetId = "cs-standard" | "math" | "project";

interface AssessmentTemplateItem {
  name: string;
  weight: number;
  isHurdle?: boolean;
  hurdleThreshold?: number;
  isFinalExam?: boolean;
}

export const ASSESSMENT_PRESETS: Record<
  AssessmentPresetId,
  { label: string; description: string; items: AssessmentTemplateItem[] }
> = {
  "cs-standard": {
    label: "CS Standard",
    description: "Assignments + Mid-sem + 50% Hurdle Final Exam",
    items: [
      { name: "Assignment 1", weight: 15 },
      { name: "Assignment 2", weight: 20 },
      { name: "Mid-semester Test / Quizzes", weight: 15 },
      {
        name: "Final Exam",
        weight: 50,
        isHurdle: true,
        hurdleThreshold: 50,
        isFinalExam: true,
      },
    ],
  },
  math: {
    label: "Math Standard",
    description: "Assignments (20%) + 80% Hurdle Final Exam",
    items: [
      { name: "Weekly Assignments", weight: 20 },
      {
        name: "Final Exam",
        weight: 80,
        isHurdle: true,
        hurdleThreshold: 50,
        isFinalExam: true,
      },
    ],
  },
  project: {
    label: "Project / Capstone",
    description: "Continuous project deliverables with Hurdle checks (no exam)",
    items: [
      { name: "Proposal & Architecture", weight: 20 },
      {
        name: "Implementation & Sprints",
        weight: 40,
        isHurdle: true,
        hurdleThreshold: 50,
      },
      {
        name: "Final Report & Demo",
        weight: 40,
        isHurdle: true,
        hurdleThreshold: 50,
      },
    ],
  },
};

export interface CourseAssessmentMeta {
  /** Official Handbook reference year verified against handbook.unimelb.edu.au */
  handbookYear: string;
  hurdleNoteEn: string;
  hurdleNoteZh: string;
  isPassFail?: boolean;
}

export function getHandbookAssessmentUrl(courseCode: string): string {
  return `https://handbook.unimelb.edu.au/subjects/${courseCode.toLowerCase()}/assessment`;
}

/**
 * UniMelb Handbook-verified (2026/2027) assessment templates for all 48 built-in subjects.
 * Always fully editable by the student to match any semester-specific LMS updates.
 */
export const DEFAULT_COURSE_ASSESSMENTS: Record<
  string,
  AssessmentTemplateItem[]
> = {
  // --- Level 1 Science ---
  COMP10001: [
    { name: "Weekly Workshop Assignments", weight: 10 },
    { name: "Mid-Semester Test", weight: 10 },
    { name: "Project Stage 1", weight: 15 },
    { name: "Project Stage 2", weight: 15 },
    { name: "Final Exam", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP10002: [
    { name: "Assignment 1 (C)", weight: 15 },
    { name: "Assignment 2 (C)", weight: 15 },
    { name: "Mid-Semester Test", weight: 10 },
    { name: "Final Exam", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  MAST10005: [
    { name: "Written / Online Assignments", weight: 15 },
    { name: "Online Test", weight: 5 },
    { name: "Mid-Semester Test", weight: 20 },
    { name: "Final Exam (3h)", weight: 60, isFinalExam: true },
  ],
  MAST10006: [
    { name: "Assignments (8–10)", weight: 20 },
    { name: "Final Exam (3h)", weight: 80, isFinalExam: true },
  ],
  MAST10007: [
    { name: "Assignments (8–10)", weight: 20 },
    { name: "Computer Lab Test", weight: 10 },
    { name: "Final Exam (3h)", weight: 70, isHurdle: true, hurdleThreshold: 40, isFinalExam: true },
  ],
  MAST10008: [
    { name: "Assignments (5)", weight: 12 },
    { name: "Mid-Semester Test", weight: 8 },
    { name: "Computer Lab Test", weight: 10 },
    { name: "Final Exam (3h)", weight: 70, isFinalExam: true },
  ],
  MAST10009: [
    { name: "Written Assignments", weight: 10 },
    { name: "Mid-Semester Test", weight: 10 },
    { name: "Final Exam (3h)", weight: 80, isFinalExam: true },
  ],
  MAST10010: [
    { name: "Online Quizzes (10)", weight: 10 },
    { name: "Written Assignments (2)", weight: 15 },
    { name: "Mid-Semester Test", weight: 15 },
    { name: "Final Exam (3h)", weight: 60, isFinalExam: true },
  ],
  PHYC10003: [
    { name: "Practical / Workshop Work", weight: 25, isHurdle: true, hurdleThreshold: 50 },
    { name: "Weekly Assignments (10)", weight: 15 },
    { name: "Final Exam (3h)", weight: 60, isFinalExam: true },
  ],
  SCIE10005: [
    { name: "Discovery Quizzes (5 modules)", weight: 20, isHurdle: true, hurdleThreshold: 50 },
    { name: "Report 1 (Climate / Evaluation)", weight: 20, isHurdle: true, hurdleThreshold: 50 },
    { name: "Report 2 (Scientific Paper)", weight: 20, isHurdle: true, hurdleThreshold: 50 },
    { name: "Group Project & Presentation", weight: 40, isHurdle: true, hurdleThreshold: 50 },
  ],
  PSYC10003: [
    { name: "Written Report / Assignment", weight: 35 },
    { name: "Team-Based Project", weight: 10 },
    { name: "Research Experience (REP)", weight: 5 },
    { name: "Final Exam", weight: 50, isFinalExam: true },
  ],

  // --- Level 2 Science ---
  COMP20007: [
    { name: "Project / Assignment 1", weight: 15 },
    { name: "Project / Assignment 2", weight: 15 },
    { name: "Mid-Semester Test", weight: 10 },
    { name: "Final Exam", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP20003: [
    { name: "Assignment 1 (Pair)", weight: 10 },
    { name: "Assignment 2 (Individual)", weight: 15 },
    { name: "Assignment 3 (Individual)", weight: 15 },
    { name: "Weekly Tutorial Activities", weight: 5 },
    { name: "Mid-Semester Test", weight: 10 },
    { name: "Final Exam (3h)", weight: 45, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP20008: [
    { name: "Project 1 (Data Processing)", weight: 20 },
    { name: "Project 2 (Analysis / Group)", weight: 30 },
    { name: "Final Exam (2h)", weight: 50, isHurdle: true, hurdleThreshold: 40, isFinalExam: true },
  ],
  SWEN20003: [
    { name: "Project 1 (Java)", weight: 15 },
    { name: "Project 2 (Java)", weight: 15 },
    { name: "Mid-Semester Test", weight: 10 },
    { name: "Final Exam", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  INFO20003: [
    { name: "Assignments (3 × 10%)", weight: 30, isHurdle: true, hurdleThreshold: 50 },
    { name: "Weekly Quizzes (10 × 1%)", weight: 10 },
    { name: "Final Exam (3h)", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  MAST20004: [
    { name: "Written Assignments (4)", weight: 20 },
    { name: "Final Exam (3h)", weight: 80, isFinalExam: true },
  ],
  MAST20005: [
    { name: "Written Assignments (3)", weight: 20 },
    { name: "Computer Lab Test", weight: 10 },
    { name: "Final Exam (3h)", weight: 70, isFinalExam: true },
  ],
  MAST20009: [
    { name: "Written Assignments (3–5)", weight: 20 },
    { name: "Final Exam (3h)", weight: 80, isFinalExam: true },
  ],
  MAST20026: [
    { name: "Assignments / Quizzes", weight: 15 },
    { name: "Mid-Semester Test", weight: 15 },
    { name: "Final Exam (3h)", weight: 70, isFinalExam: true },
  ],
  MAST20018: [
    { name: "Written Assignments (4)", weight: 20 },
    { name: "Final Exam (3h)", weight: 80, isFinalExam: true },
  ],
  DATA20001: [
    { name: "Assignment 1", weight: 20 },
    { name: "Assignment 2", weight: 20 },
    { name: "Mid-Semester Test", weight: 10 },
    { name: "Final Exam", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],

  // --- Level 3 Science ---
  COMP30022: [
    { name: "Project Management & Progress Reviews", weight: 45, isHurdle: true, hurdleThreshold: 50 },
    { name: "Final Product Release", weight: 20 },
    { name: "Individual Contribution & Report", weight: 20 },
    { name: "Oral Presentation", weight: 15 },
  ],
  COMP30023: [
    { name: "Project 1 (OS / C)", weight: 15 },
    { name: "Project 2 (Networking / C)", weight: 15 },
    { name: "Mid-Semester Test", weight: 10 },
    { name: "Final Exam (2h)", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP30024: [
    { name: "Project Part A", weight: 15 },
    { name: "Project Part B", weight: 15 },
    { name: "Final Exam", weight: 70, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP30026: [
    { name: "Written Assignment 1", weight: 12 },
    { name: "Written Assignment 2", weight: 12 },
    { name: "Online Quizzes / Worksheets", weight: 6 },
    { name: "Final Exam (3h)", weight: 70, isFinalExam: true },
  ],
  COMP30027: [
    { name: "Project 1", weight: 20 },
    { name: "Project 2 (Competition)", weight: 20 },
    { name: "Final Exam (2h)", weight: 60, isFinalExam: true },
  ],
  SWEN30006: [
    { name: "Projects & Workshop Exercises", weight: 40, isHurdle: true, hurdleThreshold: 50 },
    { name: "Final Exam (2h)", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  INFO30005: [
    { name: "Prototype Milestones", weight: 30 },
    { name: "Multi-Stage Group Project", weight: 70 },
  ],
  COMP30019: [
    { name: "Project 1", weight: 30 },
    { name: "Project 2 / Group Work", weight: 20 },
    { name: "Final Exam (2h)", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP30020: [
    { name: "Project 1 (Declarative)", weight: 15 },
    { name: "Project 2 (Declarative)", weight: 15 },
    { name: "Final Exam (2h)", weight: 70, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  INFO30006: [
    { name: "Group Written Report", weight: 40 },
    { name: "Mid-Semester Test", weight: 20 },
    { name: "Final Exam (2h)", weight: 40, isFinalExam: true },
  ],
  COMP30018: [
    { name: "Project Work", weight: 30, isHurdle: true, hurdleThreshold: 50 },
    { name: "Mid-Semester Test", weight: 15 },
    { name: "Final Exam", weight: 55, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  MAST30025: [
    { name: "Written Assignments (2–3)", weight: 20 },
    { name: "Final Exam (3h)", weight: 80, isFinalExam: true },
  ],

  // --- Breadth Subjects ---
  ECON10004: [
    { name: "Individual Written Assignment", weight: 15 },
    { name: "Tutorial Attendance & Participation", weight: 10 },
    { name: "Mid-Semester Test / Quizzes", weight: 20 },
    { name: "Final Exam (2h)", weight: 55, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  ECON10003: [
    { name: "Two Multiple-Choice Tests", weight: 10 },
    { name: "Assignment 1 (Group)", weight: 10 },
    { name: "Assignment 2 (Group)", weight: 10 },
    { name: "Tutorial Participation", weight: 10 },
    { name: "Final Exam (2h)", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  FNCE10002: [
    { name: "Homework / Peer-Review Tasks", weight: 15 },
    { name: "Mid-Semester Test (1h)", weight: 25 },
    { name: "Final Exam (2h)", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  CMCE10002: [
    { name: "Subject Engagement / Quizzes", weight: 10 },
    { name: "Mid-Semester Test / Assignment 1", weight: 20 },
    { name: "Group Assignment / Assignment 2", weight: 20 },
    { name: "Final Exam (2h)", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  FLTV10010: [
    { name: "Weekly Online Quizzes", weight: 20 },
    { name: "Visual Sequence", weight: 40 },
    { name: "Director's Statement", weight: 40 },
  ],
  EDUC10057: [
    { name: "Quizzes / In-Class Tests", weight: 20 },
    { name: "Applied Project / ePortfolio Part A", weight: 40 },
    { name: "Wellbeing Plan / ePortfolio Part B", weight: 40 },
  ],
  CCDP10003: [
    { name: "Assessment 1 (Game Concept & Plan)", weight: 50 },
    { name: "Assessment 2 (Game Analysis Essay)", weight: 50 },
  ],
  MUSI20150: [
    { name: "Weekly Online Quizzes", weight: 40 },
    { name: "Essay (2,400 words)", weight: 60 },
  ],
  MUSI20206: [
    { name: "Web-Based Quizzes", weight: 40 },
    { name: "Written Assignment (2,400 words)", weight: 60 },
  ],
  MUSI20149: [
    { name: "Weekly Online Quizzes", weight: 40 },
    { name: "Written Assignment (2,400 words)", weight: 60 },
  ],
  MUSI20225: [
    { name: "Graded Discussions & Reflections", weight: 50 },
    { name: "Portfolio & Oral Presentation", weight: 50 },
  ],
  FLTV20005: [
    { name: "Director's Pre-Visualisation Assignment", weight: 50 },
    { name: "On-Campus Digital Exam (2h)", weight: 50, isFinalExam: true },
  ],
  MUSI20164: [
    { name: "Class Contribution & Performances", weight: 50 },
    { name: "Ensemble Performance", weight: 35 },
    { name: "Written Review", weight: 15 },
  ],
  FLTV30022: [
    { name: "Workshop Participation", weight: 10 },
    { name: "Formatted Film Script (3–5 pages)", weight: 45 },
    { name: "Character Breakdown", weight: 15 },
    { name: "Storyboard / Pre-Visualisation", weight: 15 },
    { name: "Oral Director's Statement (2 min)", weight: 15 },
  ],
};

export const COURSE_ASSESSMENT_META: Record<string, CourseAssessmentMeta> = {
  COMP10001: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Combined hurdles: ≥ 20/40 on projects & workshop assignments AND ≥ 30/60 on mid-sem test + final exam.",
    hurdleNoteZh: "组合 Hurdle：Project+作业合计需 ≥ 20/40，且期中测试+期末考试合计需 ≥ 30/60。",
  },
  COMP10002: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Combined hurdles: project/assignment hurdle (e.g. ≥ 12/30) AND test + final exam hurdle (e.g. ≥ 28/70). Confirm exact split on LMS.",
    hurdleNoteZh: "组合 Hurdle：作业部分与考试部分（期中+期末）均设有最低达标线，具体比例请以当学期 LMS 为准。",
  },
  MAST10005: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone exam hurdle listed in Handbook (50% overall pass required).",
    hurdleNoteZh: "Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  MAST10006: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone exam hurdle listed in Handbook (50% overall pass required).",
    hurdleNoteZh: "Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  MAST10007: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Exam hurdle: must score at least 40% on the 3-hour written examination.",
    hurdleNoteZh: "期末 Hurdle：3 小时笔试至少需考到 40%（注意不是 50%），且总评 ≥ 50%。",
  },
  MAST10008: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "50% overall pass required; check LMS for any semester-specific hurdle rules.",
    hurdleNoteZh: "总评需 ≥ 50%，具体细则请以当学期 LMS 为准。",
  },
  MAST10009: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "50% overall pass required; check LMS for any semester-specific hurdle rules.",
    hurdleNoteZh: "总评需 ≥ 50%，具体细则请以当学期 LMS 为准。",
  },
  MAST10010: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone exam hurdle listed in Handbook (50% overall pass required).",
    hurdleNoteZh: "Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  PHYC10003: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Practical hurdle: ≥ 80% workshop attendance AND ≥ 50% in assessed practical work.",
    hurdleNoteZh: "实验 Hurdle：Workshop 出勤率 ≥ 80% 且实验成绩 ≥ 50%。",
  },
  SCIE10005: {
    handbookYear: "2026/2027",
    isPassFail: true,
    hurdleNoteEn: "Pass/Fail subject (excluded from WAM). Satisfactory completion of all quizzes, reports, and group project is a hurdle.",
    hurdleNoteZh: "本课为 Pass/Fail（不计入 WAM），所有 Quiz、报告与小组项目均需满意完成（Hurdle）。",
  },
  PSYC10003: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Attendance hurdle: ≥ 80% tutorial attendance & submission of all core assessment tasks.",
    hurdleNoteZh: "出勤 Hurdle：Tutorial 出勤率 ≥ 80%，且需提交所有核心评估任务。",
  },
  COMP20007: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Combined hurdles: ≥ 15/30 in project work AND ≥ 35/70 in mid-sem test + final exam combined.",
    hurdleNoteZh: "组合 Hurdle：Project 合计需 ≥ 15/30，且期中+期末考试合计需 ≥ 35/70。",
  },
  COMP20003: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Combined hurdles: ≥ 22.5/45 in project/coursework AND ≥ 27.5/55 in mid-sem test + final exam combined.",
    hurdleNoteZh: "组合 Hurdle：平时项目作业需 ≥ 22.5/45，且期中+期末考试合计需 ≥ 27.5/55。",
  },
  COMP20008: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Component hurdles: typically ≥ 20/50 (40%) in projects AND ≥ 20/50 (40%) in final exam.",
    hurdleNoteZh: "分项 Hurdle：Project 部分与期末考试通常均需至少达到 20/50（40%），且总评 ≥ 50%。",
  },
  SWEN20003: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Combined hurdles: ≥ 15/30 in project work AND ≥ 35/70 in mid-sem test + final exam combined.",
    hurdleNoteZh: "组合 Hurdle：Project 合计需 ≥ 15/30，且期中+期末考试合计需 ≥ 35/70。",
  },
  INFO20003: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Combined hurdles: ≥ 15/30 in assignments AND ≥ 35/70 in weekly quizzes + final exam combined.",
    hurdleNoteZh: "组合 Hurdle：作业合计需 ≥ 15/30，且每周 Quiz + 期末考试合计需 ≥ 35/70。",
  },
  MAST20004: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone exam hurdle listed in Handbook (50% overall pass required).",
    hurdleNoteZh: "Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  MAST20005: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone exam hurdle listed in Handbook (50% overall pass required).",
    hurdleNoteZh: "Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  MAST20009: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone exam hurdle listed in Handbook (50% overall pass required).",
    hurdleNoteZh: "Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  MAST20026: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Weights vary slightly between S1 and S2 (70–80% final exam); 50% overall pass required.",
    hurdleNoteZh: "S1/S2 权重可能略有差异（期末占 70%–80%），总评 ≥ 50% 通过。",
  },
  MAST20018: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Assignments 20–25% / Exam 75–80% depending on offering; 50% overall pass required.",
    hurdleNoteZh: "不同年份作业 20%–25%、期末 75%–80%，总评 ≥ 50% 通过。",
  },
  DATA20001: {
    handbookYear: "Reference",
    hurdleNoteEn: "Reference template — check the latest UniMelb Handbook/LMS for exact weights and hurdles.",
    hurdleNoteZh: "参考模板——请打开官网 Handbook 或当学期 LMS 核对最新评分比例。",
  },
  COMP30022: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Group project hurdle: the team project component must be passed to pass the subject.",
    hurdleNoteZh: "项目 Hurdle：团队开发项目部分必须及格才能通过本门 Capstone。",
  },
  COMP30023: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Combined hurdles: ≥ 20/40 on non-exam/coursework AND ≥ 30/60 on test + final exam.",
    hurdleNoteZh: "组合 Hurdle：平时非考试项需 ≥ 20/40，且期中+期末考试合计需 ≥ 30/60。",
  },
  COMP30024: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Hurdles: ≥ 15/30 in project work AND ≥ 35/70 in the written final exam.",
    hurdleNoteZh: "双 Hurdle：Project 合计需 ≥ 15/30，且期末考试需 ≥ 35/70。",
  },
  COMP30026: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone component hurdle listed in Handbook (50% overall pass required).",
    hurdleNoteZh: "Handbook 未列独立分项 Hurdle，总评 ≥ 50% 即可通过。",
  },
  COMP30027: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone component hurdle listed in Handbook (50% overall pass required).",
    hurdleNoteZh: "Handbook 未列独立分项 Hurdle，总评 ≥ 50% 即可通过。",
  },
  SWEN30006: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Hurdles: ≥ 20/40 in project work AND ≥ 30/60 in the final examination.",
    hurdleNoteZh: "双 Hurdle：项目作业需 ≥ 20/40，且期末考试需 ≥ 30/60。",
  },
  INFO30005: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Attendance hurdle: must attend at least 8 lectures and 8 tutorials to pass.",
    hurdleNoteZh: "出勤 Hurdle：至少需出席 8 节 Lecture 和 8 节 Tutorial。",
  },
  COMP30019: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Exam hurdle: must pass (≥ 50%) the 2-hour closed-book final examination.",
    hurdleNoteZh: "期末 Hurdle：2 小时闭卷期末考试必须及格（≥ 50%）。",
  },
  COMP30020: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Hurdles: ≥ 15/30 in project work AND ≥ 35/70 in the final examination.",
    hurdleNoteZh: "双 Hurdle：两个 Project 合计需 ≥ 15/30，且期末考试需 ≥ 35/70。",
  },
  INFO30006: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone exam hurdle listed; 50% overall pass required (verify current offering).",
    hurdleNoteZh: "Handbook 未列独立期末 Hurdle，总评 ≥ 50% 通过（请以当学期为准）。",
  },
  COMP30018: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Hurdles: ≥ 15/30 in project work AND ≥ 35/70 in mid-sem test + final exam combined.",
    hurdleNoteZh: "双 Hurdle：Project 需 ≥ 15/30，且期中+期末考试合计需 ≥ 35/70。",
  },
  MAST30025: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone exam hurdle listed in Handbook (50% overall pass required).",
    hurdleNoteZh: "Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  ECON10004: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Exam hurdle: must achieve ≥ 50% on the final exam (exam weight 50–60% depending on term).",
    hurdleNoteZh: "期末 Hurdle：期末考试必须及格（≥ 50%）；各学期期末占比在 50%–60% 之间。",
  },
  ECON10003: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Exam hurdle: must pass (≥ 50%) the 2-hour end-of-semester examination.",
    hurdleNoteZh: "期末 Hurdle：2 小时期末考试必须及格（≥ 50%）。",
  },
  FNCE10002: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Exam hurdle: must pass (≥ 50%) the 2-hour final examination.",
    hurdleNoteZh: "期末 Hurdle：2 小时期末考试必须及格（≥ 50%）。",
  },
  CMCE10002: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Exam hurdle: must pass (≥ 50%) final exam (S1: 10/20/20/50; S2: 10/15/25/50).",
    hurdleNoteZh: "期末 Hurdle：期末考试必须及格（S1 比例 10/20/20/50，S2 比例 10/15/25/50）。",
  },
  FLTV10010: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Submission hurdle: must make a genuine attempt on all assessment components.",
    hurdleNoteZh: "提交 Hurdle：所有评估作业均需认真作答并提交，不可缺交。",
  },
  EDUC10057: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Attendance hurdle: minimum 70% tutorial/workshop attendance required.",
    hurdleNoteZh: "出勤 Hurdle：Tutorial / Workshop 出勤率至少需达到 70%。",
  },
  CCDP10003: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No exam hurdle; must complete and submit both assessment tasks.",
    hurdleNoteZh: "无期末考试；需按要求提交两项评估作业。",
  },
  MUSI20150: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone exam hurdle listed (online quizzes + essay; 50% overall pass).",
    hurdleNoteZh: "无期末考试与独立分项 Hurdle（线上 Quiz + 论文，总评 ≥ 50% 通过）。",
  },
  MUSI20206: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Submission hurdle: must submit a genuine attempt for all assessment items.",
    hurdleNoteZh: "提交 Hurdle：所有评估项目均需完整提交（不可缺交）。",
  },
  MUSI20149: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "No standalone exam hurdle listed (online quizzes + essay; 50% overall pass).",
    hurdleNoteZh: "无期末考试与独立分项 Hurdle（线上 Quiz + 论文，总评 ≥ 50% 通过）。",
  },
  MUSI20225: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Submission hurdle: must submit a genuine attempt on all assessment components.",
    hurdleNoteZh: "提交 Hurdle：所有讨论与作品集任务均需完整提交。",
  },
  FLTV20005: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Submission hurdle: must make a genuine attempt on both the assignment and digital exam.",
    hurdleNoteZh: "提交 Hurdle：作业与机考均需认真作答并提交。",
  },
  MUSI20164: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Submission & participation hurdle: must complete all practical and written elements.",
    hurdleNoteZh: "参与与提交 Hurdle：需完成全部课堂演奏、演出与书面乐评任务。",
  },
  FLTV30022: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Hurdles: ≥ 75% class attendance AND genuine attempt submitted for all assessment tasks.",
    hurdleNoteZh: "双 Hurdle：出勤率 ≥ 75%，且 5 项评估任务均需完整提交。",
  },
};

export function getCourseAssessmentMeta(
  courseCode: string
): CourseAssessmentMeta | null {
  return COURSE_ASSESSMENT_META[courseCode] ?? null;
}

function instantiateTemplates(
  templates: AssessmentTemplateItem[],
  prefix: string
): AssessmentItem[] {
  return templates.map((t, idx) => ({
    id: `${prefix}-${idx + 1}`,
    name: t.name,
    weight: t.weight,
    score: null,
    isHurdle: t.isHurdle,
    hurdleThreshold: t.hurdleThreshold ?? (t.isHurdle ? 50 : undefined),
    isFinalExam: t.isFinalExam,
  }));
}

export function createAssessmentsFromPreset(
  presetId: AssessmentPresetId
): AssessmentItem[] {
  return instantiateTemplates(ASSESSMENT_PRESETS[presetId].items, presetId);
}

export function getDefaultAssessmentsForCourse(
  courseCode: string
): AssessmentItem[] {
  const exact = DEFAULT_COURSE_ASSESSMENTS[courseCode];
  if (exact) {
    return instantiateTemplates(exact, courseCode.toLowerCase());
  }
  if (courseCode.startsWith("MAST")) {
    return createAssessmentsFromPreset("math");
  }
  return createAssessmentsFromPreset("cs-standard");
}

function getBaseGrade(score: number): AssessmentGradeCode {
  if (score >= 80) return "H1";
  if (score >= 75) return "H2A";
  if (score >= 70) return "H2B";
  if (score >= 65) return "H3";
  if (score >= 50) return "P";
  return "N";
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Converts an earned raw mark and full mark (e.g., 19 / 20) into a 0-100 percentage.
 */
export function computeAssessmentPercent(
  rawScore: number | null | undefined,
  maxScore: number | undefined = 100
): number | null {
  if (
    rawScore === null ||
    rawScore === undefined ||
    !Number.isFinite(rawScore) ||
    rawScore < 0
  ) {
    return null;
  }
  const effectiveMax =
    typeof maxScore === "number" && Number.isFinite(maxScore) && maxScore > 0
      ? maxScore
      : 100;
  const pct = (rawScore / effectiveMax) * 100;
  return Math.round(Math.min(100, Math.max(0, pct)) * 100) / 100;
}

const TARGET_BENCHMARKS = [
  { label: "Pass (P)", targetTotal: 50 },
  { label: "H2A", targetTotal: 75 },
  { label: "H1", targetTotal: 80 },
] as const;

/**
 * Pure calculation engine for per-course weighted totals, Hurdle NH detection,
 * and reverse-calculating required scores on remaining ungraded assessments.
 */
export function calculateAssessmentSummary(
  items: AssessmentItem[]
): AssessmentSummary {
  const totalWeight = round1(
    items.reduce((sum, item) => sum + (Number.isFinite(item.weight) ? item.weight : 0), 0)
  );
  const isWeightValid = Math.abs(totalWeight - 100) < 0.01;

  let completedWeight = 0;
  let earnedPoints = 0;
  const failedHurdles: AssessmentItem[] = [];
  const ungradedHurdles: AssessmentItem[] = [];

  for (const item of items) {
    const threshold = item.hurdleThreshold ?? 50;
    const resolvedScore =
      item.score !== null && typeof item.score === "number"
        ? item.score
        : computeAssessmentPercent(item.rawScore, item.maxScore);
    const hasScore =
      resolvedScore !== null &&
      typeof resolvedScore === "number" &&
      !Number.isNaN(resolvedScore) &&
      resolvedScore >= 0 &&
      resolvedScore <= 100;

    if (hasScore) {
      const score = resolvedScore as number;
      completedWeight += item.weight;
      earnedPoints += (score * item.weight) / 100;
      if (item.isHurdle && score < threshold) {
        failedHurdles.push(item);
      }
    } else if (item.isHurdle) {
      ungradedHurdles.push(item);
    }
  }

  completedWeight = round1(completedWeight);
  earnedPoints = round1(earnedPoints);
  const remainingWeight = round1(Math.max(0, totalWeight - completedWeight));

  const currentAverage =
    completedWeight > 0
      ? round1((earnedPoints / completedWeight) * 100)
      : null;

  const isFullyGraded = totalWeight > 0 && remainingWeight < 0.01;
  const finalTotalScore = isFullyGraded ? earnedPoints : null;
  const liveProjectedScore = isFullyGraded ? finalTotalScore : currentAverage;

  const effectiveTotalForGrade = finalTotalScore ?? earnedPoints;
  const isTechnicalFail =
    failedHurdles.length > 0 && effectiveTotalForGrade >= 50;

  let grade: AssessmentGradeCode | null = null;
  if (completedWeight > 0) {
    if (isTechnicalFail) {
      grade = "NH";
    } else if (failedHurdles.length > 0) {
      grade = "N";
    } else if (finalTotalScore !== null) {
      grade = getBaseGrade(finalTotalScore);
    } else if (currentAverage !== null) {
      grade = getBaseGrade(currentAverage);
    }
  }

  // Highest ungraded hurdle threshold (e.g., 50% on final exam)
  const highestUngradedHurdle =
    ungradedHurdles.length > 0
      ? Math.max(...ungradedHurdles.map((h) => h.hurdleThreshold ?? 50))
      : null;

  const targets: TargetRequirement[] = TARGET_BENCHMARKS.map(
    ({ label, targetTotal }) => {
      // If a hurdle is already failed, passing or hitting any target is impossible
      if (failedHurdles.length > 0) {
        return {
          label,
          targetTotal,
          status: "impossible",
          requiredPercent: null,
          effectivePercent: null,
          hurdleBinding: false,
        };
      }

      if (remainingWeight < 0.01) {
        const achieved = earnedPoints >= targetTotal;
        return {
          label,
          targetTotal,
          status: achieved ? "achieved" : "impossible",
          requiredPercent: null,
          effectivePercent: null,
          hurdleBinding: false,
        };
      }

      const rawNeeded = ((targetTotal - earnedPoints) / remainingWeight) * 100;
      const neededRounded = round1(Math.max(0, rawNeeded));

      if (rawNeeded > 100.001) {
        return {
          label,
          targetTotal,
          status: "impossible",
          requiredPercent: round1(rawNeeded),
          effectivePercent: null,
          hurdleBinding: false,
        };
      }

      const hurdleFloor = highestUngradedHurdle ?? 0;
      const hurdleBinding = highestUngradedHurdle !== null && hurdleFloor > rawNeeded;

      if (rawNeeded <= 0 && !hurdleBinding) {
        return {
          label,
          targetTotal,
          status: "achieved",
          requiredPercent: 0,
          effectivePercent: 0,
          hurdleBinding: false,
        };
      }

      const effective = round1(Math.max(neededRounded, hurdleFloor));
      return {
        label,
        targetTotal,
        status: "needed",
        requiredPercent: neededRounded,
        effectivePercent: effective,
        hurdleBinding,
      };
    }
  );

  return {
    totalWeight,
    isWeightValid,
    completedWeight,
    remainingWeight,
    earnedPoints,
    currentAverage,
    finalTotalScore,
    liveProjectedScore,
    failedHurdles,
    ungradedHurdles,
    isTechnicalFail,
    grade,
    targets,
  };
}

/**
 * Lightweight parser for UniMelb Handbook Assessment text pasted by the user.
 * Supports common formats like:
 *   "Assignment 1 (15%)"
 *   "Mid-semester test - 20%"
 *   "End-of-semester examination\t50%\tHurdle"
 */
export function parseHandbookAssessmentText(rawText: string): AssessmentItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const items: AssessmentItem[] = [];
  let standaloneExamHurdle = false;

  for (const line of lines) {
    // Skip obvious table header lines
    if (/^(assessment|task|component)\b.*\b(weight|weighting|percentage|%)/i.test(line)) {
      continue;
    }

    const percentMatches = Array.from(line.matchAll(/(\d+(?:\.\d+)?)\s*%/g));
    if (percentMatches.length === 0) {
      // Standalone hurdle note mentioning the exam (e.g., "Hurdle requirement: must pass the final exam")
      if (/hurdle/i.test(line) && /exam/i.test(line)) {
        standaloneExamHurdle = true;
      }
      continue;
    }

    const weight = Number(percentMatches[0][1]);
    if (Number.isNaN(weight) || weight <= 0 || weight > 100) continue;

    const isHurdle =
      /hurdle|must\s+pass|minimum\s+mark|minimum\s+score/i.test(line);
    const isFinalExam =
      /final\s+exam|end[- ]of[- ]semester\s+exam|written\s+exam|\bexamination\b|\bexam\b/i.test(
        line
      );

    let hurdleThreshold: number | undefined = isHurdle ? 50 : undefined;
    if (isHurdle && percentMatches.length >= 2) {
      const secondPct = Number(percentMatches[1][1]);
      if (!Number.isNaN(secondPct) && secondPct > 0 && secondPct <= 100) {
        hurdleThreshold = secondPct;
      }
    }

    // Extract clean name: prefer first tab column, else text before the first percentage
    let name = "";
    if (line.includes("\t")) {
      name = line.split("\t")[0].trim();
    } else {
      const idx = percentMatches[0].index ?? 0;
      name = line.slice(0, idx).trim();
    }

    // Clean leading bullets and trailing punctuation / open parens
    name = name
      .replace(/^[-*•\d.)]+\s*/, "")
      .replace(/[\s\-–—:(,]+$/, "")
      .trim();

    if (!name) {
      name = isFinalExam ? "Final Exam" : `Assessment ${items.length + 1}`;
    }

    items.push({
      id: `parsed-${items.length + 1}`,
      name,
      weight,
      score: null,
      isHurdle,
      hurdleThreshold,
      isFinalExam,
    });
  }

  if (standaloneExamHurdle) {
    for (const item of items) {
      if (item.isFinalExam && !item.isHurdle) {
        item.isHurdle = true;
        item.hurdleThreshold = 50;
      }
    }
  }

  return items;
}
