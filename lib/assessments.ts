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
 * Strictly audited against the 2027 University of Melbourne Handbook
 * (handbook.unimelb.edu.au/2027/subjects/<code>/assessment) for all 48 built-in subjects.
 * Always fully editable by the student to match any semester-specific LMS updates.
 */
export const DEFAULT_COURSE_ASSESSMENTS: Record<
  string,
  AssessmentTemplateItem[]
> = {
  // --- Level 1 Science ---
  COMP10001: [
    { name: "Weekly Workshop Assignments", weight: 10 },
    { name: "Mid-Semester Test (1h)", weight: 10 },
    { name: "Project Stage 1 (Wk 7)", weight: 15 },
    { name: "Project Stage 2 (Wk 12)", weight: 15 },
    { name: "Final Exam (2h)", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP10002: [
    { name: "Mid-Semester Test (Wk 4/5)", weight: 15, isHurdle: true, hurdleThreshold: 47 },
    { name: "Programming Assignment 1 (Wk 7)", weight: 5 },
    { name: "Programming Assignment 2 (Wk 10)", weight: 7.5 },
    { name: "Written Commentary / Quiz 1 (Wk 8)", weight: 5 },
    { name: "Written Commentary / Quiz 2 (Wk 11)", weight: 7.5 },
    { name: "Final Exam (2h)", weight: 60, isHurdle: true, hurdleThreshold: 47, isFinalExam: true },
  ],
  MAST10005: [
    { name: "Assignments (6–8)", weight: 15 },
    { name: "Online Test (Wk 4–5)", weight: 5 },
    { name: "Mid-Semester In-Class Test", weight: 20 },
    { name: "Final Exam (3h)", weight: 60, isFinalExam: true },
  ],
  MAST10006: [
    { name: "Assignments (6–8)", weight: 20 },
    { name: "Mid-Semester Test (45m)", weight: 20 },
    { name: "Final Exam (3h)", weight: 60, isFinalExam: true },
  ],
  MAST10007: [
    { name: "Assignments (8–10)", weight: 10 },
    { name: "Computer Lab Test (45m)", weight: 10 },
    { name: "Final Exam (3h)", weight: 80, isHurdle: true, hurdleThreshold: 40, isFinalExam: true },
  ],
  MAST10008: [
    { name: "Assignments (5)", weight: 12 },
    { name: "Mid-Semester Test (45m)", weight: 8 },
    { name: "Computer Lab Test (45m)", weight: 10 },
    { name: "Final Exam (3h)", weight: 70, isFinalExam: true },
  ],
  MAST10009: [
    { name: "Written Assignments (2–3)", weight: 15 },
    { name: "Mid-Semester Test (45m)", weight: 15 },
    { name: "Final Exam (3h)", weight: 70, isFinalExam: true },
  ],
  MAST10010: [
    { name: "Weekly Quizzes (10)", weight: 10 },
    { name: "Written Assignments (2)", weight: 15 },
    { name: "Mid-Semester Test (45m)", weight: 15 },
    { name: "Final Exam (3h)", weight: 60, isFinalExam: true },
  ],
  PHYC10003: [
    { name: "Practical / Workshop Work", weight: 25, isHurdle: true, hurdleThreshold: 50 },
    { name: "Weekly Assignments (10)", weight: 15 },
    { name: "Final Exam (3h)", weight: 60, isFinalExam: true },
  ],
  SCIE10005: [
    { name: "Discovery Quizzes (Wk 1–5)", weight: 20, isHurdle: true, hurdleThreshold: 50 },
    { name: "Report 1 (Climate / Evaluation)", weight: 20, isHurdle: true, hurdleThreshold: 50 },
    { name: "Report 2 (Scientific Paper)", weight: 20, isHurdle: true, hurdleThreshold: 50 },
    { name: "Group Project & Presentation", weight: 40, isHurdle: true, hurdleThreshold: 50 },
  ],
  PSYC10003: [
    { name: "Team-Based Project (Wk 5–6)", weight: 10 },
    { name: "Individual Literature Review / Report", weight: 35 },
    { name: "Research Experience Program (REP)", weight: 5 },
    { name: "Multiple-Choice Exam (2h)", weight: 50, isFinalExam: true },
  ],

  // --- Level 2 Science ---
  COMP20007: [
    { name: "Project 1 (Wk 6)", weight: 10 },
    { name: "Project 2 (Wk 12)", weight: 20 },
    { name: "Mid-Semester Test (45m)", weight: 10 },
    { name: "Final Exam (3h)", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP20003: [
    { name: "Programming Assignment 1 (Pair, Wk 3–4)", weight: 10 },
    { name: "Programming Assignment 2 (Wk 6–7)", weight: 15 },
    { name: "Programming Assignment 3 (Wk 11–12)", weight: 15 },
    { name: "Weekly Tutorial Activities", weight: 5 },
    { name: "Mid-Semester Test (Wk 8)", weight: 10 },
    { name: "Closed-Book Exam (3h)", weight: 45, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP20008: [
    { name: "Continuous Assessment / Projects (Wk 5 & 11)", weight: 50, isHurdle: true, hurdleThreshold: 40 },
    { name: "Final Exam (2h Closed-Book)", weight: 50, isHurdle: true, hurdleThreshold: 40, isFinalExam: true },
  ],
  SWEN20003: [
    { name: "In-Tutorial Design Activity 1 (Wk 3)", weight: 2.5 },
    { name: "In-Tutorial Design Activity 2 (Wk 5)", weight: 2.5 },
    { name: "Programming Assignment 1 (Wk 6)", weight: 10 },
    { name: "Closed-Book Code Assessment 1 (Wk 8)", weight: 10, isHurdle: true, hurdleThreshold: 50 },
    { name: "Programming Assignment 2 (Wk 10)", weight: 15 },
    { name: "Closed-Book Code Assessment 2 (Wk 12)", weight: 10, isHurdle: true, hurdleThreshold: 50 },
    { name: "Written Final Exam (2h)", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  INFO20003: [
    { name: "Assignments (3 × 10%)", weight: 30, isHurdle: true, hurdleThreshold: 50 },
    { name: "Weekly Quizzes (10 × 1%)", weight: 10 },
    { name: "Open-Book Final Exam (3h)", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  MAST20004: [
    { name: "In-Class Engagement", weight: 10 },
    { name: "Written Assignments (Fortnightly)", weight: 10 },
    { name: "Computer Lab Test (45m)", weight: 15 },
    { name: "Final Exam (3h)", weight: 65, isFinalExam: true },
  ],
  MAST20005: [
    { name: "Written Assignments (3)", weight: 20 },
    { name: "Computer Lab Test (45m)", weight: 10 },
    { name: "Final Exam (3h)", weight: 70, isFinalExam: true },
  ],
  MAST20009: [
    { name: "Written Assignments (3–5)", weight: 20 },
    { name: "Final Exam (3h)", weight: 80, isFinalExam: true },
  ],
  MAST20026: [
    { name: "Assignments (4–6)", weight: 10 },
    { name: "In-Class Mid-Semester Test (45m)", weight: 15 },
    { name: "In-Class Engagement", weight: 10 },
    { name: "Final Exam (3h)", weight: 65, isFinalExam: true },
  ],
  MAST20018: [
    { name: "Written Assignments (4)", weight: 25 },
    { name: "Final Exam (3h)", weight: 75, isFinalExam: true },
  ],
  DATA20001: [
    { name: "Subject Engagement", weight: 10 },
    { name: "Mid-Semester Test (45m)", weight: 20 },
    { name: "Group Assignment (Wk 11–12)", weight: 20 },
    { name: "Final Exam (2h)", weight: 50, isHurdle: true, hurdleThreshold: 45, isFinalExam: true },
  ],

  // --- Level 3 Science ---
  COMP30022: [
    { name: "Group Project & Progress Reviews", weight: 45, isHurdle: true, hurdleThreshold: 50 },
    { name: "Final Product Release", weight: 20 },
    { name: "Oral Presentation (Wk 12)", weight: 15 },
    { name: "Individual Written Report", weight: 20 },
  ],
  COMP30023: [
    { name: "Project Work (2 Stages)", weight: 30, isHurdle: true, hurdleThreshold: 50 },
    { name: "Mid-Semester Test", weight: 10 },
    { name: "Final Exam (2h)", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP30024: [
    { name: "Programming Project (2 Parts)", weight: 30, isHurdle: true, hurdleThreshold: 50 },
    { name: "Written Final Exam (3h)", weight: 70, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  COMP30026: [
    { name: "Written Assignment 1 (Wk 5/6)", weight: 12 },
    { name: "Written Assignment 2 (Wk 11/12)", weight: 12 },
    { name: "Online Quizzes (12, drop lowest 3)", weight: 6 },
    { name: "Closed-Book Final Exam (3h)", weight: 70, isFinalExam: true },
  ],
  COMP30027: [
    { name: "Individual Project 1 (Wk 4–6)", weight: 20 },
    { name: "Project 2: Prediction Competition (Wk 9–11)", weight: 20 },
    { name: "Closed-Book Final Exam (2h)", weight: 60, isFinalExam: true },
  ],
  SWEN30006: [
    { name: "Project Work & Workshops (2 Projects)", weight: 40, isHurdle: true, hurdleThreshold: 50 },
    { name: "Closed-Book Final Exam (2h)", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  INFO30005: [
    { name: "Critical Review Report (Wk 3/4)", weight: 30 },
    { name: "Multi-Stage Group Project", weight: 70 },
  ],
  COMP30019: [
    { name: "A1: Design Document (Wk 6)", weight: 14 },
    { name: "A1: Working Prototype & Oral (Wk 7–8)", weight: 20 },
    { name: "A1: Documentation of Teamwork (Wk 7)", weight: 6 },
    { name: "A2: Demonstration Video (Wk 12)", weight: 8 },
    { name: "A2: Software Repository & Oral", weight: 36 },
    { name: "A2: Written Report", weight: 10 },
    { name: "A2: Documentation of Teamwork", weight: 6 },
  ],
  COMP30020: [
    { name: "Project Work (Wk 6 & 11)", weight: 30, isHurdle: true, hurdleThreshold: 50 },
    { name: "Written Final Exam (2h)", weight: 70, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  INFO30006: [
    { name: "Group Written Report (Wk 8)", weight: 40 },
    { name: "Mid-Semester Test (40m, Wk 6–8)", weight: 20 },
    { name: "Open-Book Final Exam (2h)", weight: 40, isFinalExam: true },
  ],
  COMP30018: [
    { name: "Project Work (Programming & Report)", weight: 30, isHurdle: true, hurdleThreshold: 50 },
    { name: "Mid-Semester Test", weight: 15 },
    { name: "Final Exam", weight: 55, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  MAST30025: [
    { name: "Written Assignments (2–3)", weight: 20 },
    { name: "Final Exam (3h)", weight: 80, isFinalExam: true },
  ],

  // --- Breadth Subjects ---
  ECON10004: [
    { name: "Mid-Semester Test (Wk 4–7)", weight: 25 },
    { name: "Individual Written Assignment (Wk 7–10)", weight: 15 },
    { name: "Tutorial Attendance & Participation", weight: 10 },
    { name: "Final Exam (2h)", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  ECON10003: [
    { name: "Two Multiple-Choice Tests (Wk 4 & 11)", weight: 10 },
    { name: "Assignment 1 (Group Article Review)", weight: 10 },
    { name: "Assignment 2 (Group Written Response)", weight: 10 },
    { name: "Tutorial Attendance & Participation", weight: 10 },
    { name: "Final Exam (2h)", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  FNCE10002: [
    { name: "Peer-Review Tasks / Homework", weight: 15 },
    { name: "Mid-Semester Test (1h)", weight: 25 },
    { name: "Final Exam (2h)", weight: 60, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  CMCE10002: [
    { name: "Subject Engagement", weight: 10 },
    { name: "Mid-Semester Test (1h)", weight: 20 },
    { name: "Group Assignment (Wk 9–12)", weight: 20 },
    { name: "Final Exam (2h)", weight: 50, isHurdle: true, hurdleThreshold: 50, isFinalExam: true },
  ],
  FLTV10010: [
    { name: "Weekly Quizzes (12)", weight: 20 },
    { name: "Visual Sequence & Audio Presentation", weight: 50, isHurdle: true, hurdleThreshold: 50 },
    { name: "Director's Statement", weight: 30 },
  ],
  EDUC10057: [
    { name: "Two In-Class Quizzes (30m each)", weight: 20 },
    { name: "ePortfolio Part A (Critical Review)", weight: 40 },
    { name: "ePortfolio Part B (Wellbeing Plan)", weight: 40 },
  ],
  CCDP10003: [
    { name: "Assessment 1 (Game Concept & Plan, Wk 6)", weight: 50 },
    { name: "Assessment 2 (Single Game Written Essay)", weight: 50 },
  ],
  MUSI20150: [
    { name: "Weekly Online Quizzes", weight: 50 },
    { name: "On-Campus Written Exam (2h)", weight: 50, isFinalExam: true },
  ],
  MUSI20206: [
    { name: "Weekly Online Quizzes", weight: 50 },
    { name: "On-Campus Final Exam (2h)", weight: 50, isFinalExam: true },
  ],
  MUSI20149: [
    { name: "Weekly Online Quizzes", weight: 50 },
    { name: "On-Campus Written Exam (2h)", weight: 50, isFinalExam: true },
  ],
  MUSI20225: [
    { name: "Online Reading Annotations (8)", weight: 50 },
    { name: "Research Report (2,000 words)", weight: 50 },
  ],
  FLTV20005: [
    { name: "Director's Pre-Visualisation Assignment (Wk 5–6)", weight: 50 },
    { name: "On-Campus Digital Exam (2h)", weight: 50, isFinalExam: true },
  ],
  MUSI20164: [
    { name: "Classroom Participation & Performances", weight: 50 },
    { name: "Group Performance (Wk 12)", weight: 35 },
    { name: "Written Review (500 words)", weight: 15 },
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
    handbookYear: "2027",
    hurdleNoteEn: "Combined hurdles: ≥ 20/40 on projects & workshop assignments AND ≥ 30/60 on mid-sem test + final exam.",
    hurdleNoteZh: "组合 Hurdle：Project + 作业合计需 ≥ 20/40，且期中测试 + 期末考试合计需 ≥ 30/60。",
  },
  COMP10002: {
    handbookYear: "2027",
    hurdleNoteEn: "S1 / 2027: Combined hurdle ≥ 35/75 across Mid-Semester Test (15%) + Final Exam (60%). Note: S2 offering may use Problem Sets 5% / Quiz 15% / 2 Assignments 40% / Exam 40%.",
    hurdleNoteZh: "2027 S1：期中考试 (15%) + 期末考试 (60%) 合计需 ≥ 35/75（两份编程作业 5%+7.5% 及对应随堂闭卷 Commentary 5%+7.5%）。注：S2 比例可能不同，请以官网对应学期为准。",
  },
  MAST10005: {
    handbookYear: "2027",
    hurdleNoteEn: "No standalone exam hurdle listed in 2027 Handbook (50% overall pass required).",
    hurdleNoteZh: "2027 Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  MAST10006: {
    handbookYear: "2027",
    hurdleNoteEn: "2027 structure: Assignments 20% + Mid-Semester Test 20% + Final Exam 60%. No standalone exam hurdle listed (50% overall pass).",
    hurdleNoteZh: "2027 最新结构为 20% 作业 + 20% 期中 + 60% 期末；未列独立期末 Hurdle，总评 ≥ 50% 通过。",
  },
  MAST10007: {
    handbookYear: "2027",
    hurdleNoteEn: "2027 structure: Assignments 10% + Lab Test 10% + Final Exam 80%. Exam hurdle: must achieve ≥ 40% on the 3-hour written exam.",
    hurdleNoteZh: "2027 最新结构为 10% 作业 + 10% 上机测试 + 80% 期末；期末笔试 Hurdle 为 ≥ 40%（且总评 ≥ 50%）。",
  },
  MAST10008: {
    handbookYear: "2027",
    hurdleNoteEn: "50% overall pass required; check LMS for any semester-specific hurdle rules.",
    hurdleNoteZh: "总评需 ≥ 50%，具体细则请以当学期 LMS 为准。",
  },
  MAST10009: {
    handbookYear: "2026/2027",
    hurdleNoteEn: "Assignments 15% + Mid-Sem Test 15% + Final Exam 70%; 50% overall pass required.",
    hurdleNoteZh: "作业 15% + 期中测试 15% + 期末考试 70%，总评需 ≥ 50%（具体细则以当学期 LMS 为准）。",
  },
  MAST10010: {
    handbookYear: "2027",
    hurdleNoteEn: "No standalone exam hurdle listed in 2027 Handbook (50% overall pass required).",
    hurdleNoteZh: "2027 Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  PHYC10003: {
    handbookYear: "2027",
    hurdleNoteEn: "Practical hurdle: ≥ 80% workshop attendance & submission AND ≥ 50% in assessed practical work.",
    hurdleNoteZh: "实验 Hurdle：Workshop 出勤与提交 ≥ 80%，且实验评估成绩 ≥ 50%。",
  },
  SCIE10005: {
    handbookYear: "2027",
    isPassFail: true,
    hurdleNoteEn: "Pass/Fail subject (excluded from WAM). Satisfactory completion of all 4 components (Quizzes, Report 1, Report 2, Group Project) is a hurdle.",
    hurdleNoteZh: "本课为 Pass/Fail（不计入 WAM），所有 4 项任务（Quiz、报告 1、报告 2、小组项目）均需满意完成（Hurdle）。",
  },
  PSYC10003: {
    handbookYear: "2027",
    hurdleNoteEn: "Attendance hurdle: ≥ 80% tutorial & team-based class attendance (missed classes require catch-up essay without mitigating circumstances).",
    hurdleNoteZh: "出勤 Hurdle：Tutorial 与小组课出勤率 ≥ 80%（无特殊原因缺课需补交论文）。",
  },
  COMP20007: {
    handbookYear: "2027",
    hurdleNoteEn: "Combined hurdles: ≥ 15/30 across Project 1 (10%) + Project 2 (20%) AND ≥ 35/70 across Mid-Sem Test (10%) + Final Exam (60%).",
    hurdleNoteZh: "组合 Hurdle：Project 1 (10%) + Project 2 (20%) 合计需 ≥ 15/30，且期中 (10%) + 期末 (60%) 合计需 ≥ 35/70。",
  },
  COMP20003: {
    handbookYear: "2027",
    hurdleNoteEn: "Combined hurdles: ≥ 22.5/45 in programming assignments & tutorials AND ≥ 27.5/55 in Mid-Sem Test (10%) + Final Exam (45%).",
    hurdleNoteZh: "组合 Hurdle：平时编程作业与课堂活动需 ≥ 22.5/45，且期中 (10%) + 期末 (45%) 合计需 ≥ 27.5/55。",
  },
  COMP20008: {
    handbookYear: "2027",
    hurdleNoteEn: "Component hurdles: ≥ 20/50 (40%) in continuous project work AND ≥ 20/50 (40%) in the 2-hour closed-book final exam.",
    hurdleNoteZh: "双 Hurdle：平时 Project (50%) 需 ≥ 20/50 (40%)，且 2 小时闭卷期末 (50%) 需 ≥ 20/50 (40%)，总评 ≥ 50%。",
  },
  SWEN20003: {
    handbookYear: "2027",
    hurdleNoteEn: "2027 hurdles: ≥ 10/20 across the two Closed-Book Code Assessments (Wk 8 & 12) AND ≥ 25/50 in the 2-hour Final Exam.",
    hurdleNoteZh: "2027 最新 Hurdle：第 8/12 周两次随堂闭卷代码评估合计需 ≥ 10/20，且 2 小时期末笔试需 ≥ 25/50。",
  },
  INFO20003: {
    handbookYear: "2027",
    hurdleNoteEn: "Combined hurdles: ≥ 15/30 (50%) in the 3 assignments AND ≥ 35/70 (50%) cumulatively across weekly quizzes + open-book final exam.",
    hurdleNoteZh: "组合 Hurdle：3 份作业合计需 ≥ 15/30，且每周 Quiz (10%) + 开卷期末 (60%) 合计需 ≥ 35/70。",
  },
  MAST20004: {
    handbookYear: "2027",
    hurdleNoteEn: "2027 structure: In-class engagement 10% + Assignments 10% + Lab Test 15% + Final Exam 65%. No standalone exam hurdle listed.",
    hurdleNoteZh: "2027 最新结构为课堂参与 10% + 作业 10% + 上机测试 15% + 期末 65%；未列独立期末 Hurdle，总评 ≥ 50% 通过。",
  },
  MAST20005: {
    handbookYear: "2027",
    hurdleNoteEn: "No standalone exam hurdle listed in 2027 Handbook (50% overall pass required).",
    hurdleNoteZh: "2027 Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  MAST20009: {
    handbookYear: "2027",
    hurdleNoteEn: "No standalone exam hurdle listed in 2027 Handbook (50% overall pass required).",
    hurdleNoteZh: "2027 Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  MAST20026: {
    handbookYear: "2027",
    hurdleNoteEn: "2027 structure: Assignments 10% + Mid-Sem Test 15% + In-Class Engagement 10% + Final Exam 65%. No standalone exam hurdle listed.",
    hurdleNoteZh: "2027 最新结构为作业 10% + 期中 15% + 课堂参与 10% + 期末 65%；总评 ≥ 50% 通过。",
  },
  MAST20018: {
    handbookYear: "2027",
    hurdleNoteEn: "2027 structure: Written Assignments 25% + Final Exam 75%. No standalone exam hurdle listed.",
    hurdleNoteZh: "2027 结构为 4 份作业 25% + 期末 75%，总评 ≥ 50% 通过。",
  },
  DATA20001: {
    handbookYear: "Note",
    hurdleNoteEn: "DATA20001 is not an active 2027 UniMelb code (shown weights follow BUSA20001: 45% combined hurdle on Mid-Sem + Exam). Verify your subject code.",
    hurdleNoteZh: "提示：2027 Handbook 中无 DATA20001 代码（此处暂按 BUSA20001 模板：期中+期末合计需 ≥ 45%），请核对课程代码。",
  },
  COMP30022: {
    handbookYear: "2027",
    hurdleNoteEn: "Group project hurdle: the ongoing team project component must be passed to pass the subject.",
    hurdleNoteZh: "项目 Hurdle：团队持续开发项目部分必须及格才能通过本门 Capstone。",
  },
  COMP30023: {
    handbookYear: "2027",
    hurdleNoteEn: "Combined hurdles: ≥ 15/30 in Project Work (2 stages) AND ≥ 35/70 in Mid-Semester Test (10%) + Final Exam (60%) combined.",
    hurdleNoteZh: "组合 Hurdle：两阶段 Project (30%) 需 ≥ 15/30，且期中测试 (10%) + 期末考试 (60%) 合计需 ≥ 35/70。",
  },
  COMP30024: {
    handbookYear: "2027",
    hurdleNoteEn: "Hurdles: ≥ 15/30 in the 2-part Programming Project AND ≥ 35/70 in the 3-hour Written Final Exam.",
    hurdleNoteZh: "双 Hurdle：两阶段编程项目 (30%) 需 ≥ 15/30，且 3 小时笔试期末 (70%) 需 ≥ 35/70。",
  },
  COMP30026: {
    handbookYear: "2027",
    hurdleNoteEn: "No standalone component hurdle listed in 2027 Handbook (50% overall pass required).",
    hurdleNoteZh: "2027 Handbook 未列独立分项 Hurdle，总评 ≥ 50% 即可通过。",
  },
  COMP30027: {
    handbookYear: "2027",
    hurdleNoteEn: "No standalone component hurdle listed in 2027 Handbook (50% overall pass required).",
    hurdleNoteZh: "2027 Handbook 未列独立分项 Hurdle，总评 ≥ 50% 即可通过。",
  },
  SWEN30006: {
    handbookYear: "2027",
    hurdleNoteEn: "Hurdles: ≥ 20/40 in Project Work & Workshops AND ≥ 30/60 in the 2-hour Closed-Book Final Exam.",
    hurdleNoteZh: "双 Hurdle：项目作业与 Workshop (40%) 需 ≥ 20/40，且 2 小时闭卷期末 (60%) 需 ≥ 30/60。",
  },
  INFO30005: {
    handbookYear: "2027",
    hurdleNoteEn: "Critical Review 30% + Multi-Stage Group Project 70% (with peer-review modulation); attendance/participation hurdle applies.",
    hurdleNoteZh: "2027 为 30% 批判性综述 + 70% 团队大项目（含组员互评调分），设有出勤与参与 Hurdle。",
  },
  COMP30019: {
    handbookYear: "2027",
    hurdleNoteEn: "2027 is 100% project-based (no final exam): Assignment 1 (40%) + Assignment 2 (60%) with individual interactive oral assessments.",
    hurdleNoteZh: "2027 已改为 100% 项目制（无期末笔试）：Assignment 1 (40%) + Assignment 2 (60%)，含个人口头答辩评估。",
  },
  COMP30020: {
    handbookYear: "Archived",
    hurdleNoteEn: "Not offered in 2027 Handbook. Recent offering hurdles: ≥ 15/30 in Project Work AND ≥ 35/70 in Final Exam.",
    hurdleNoteZh: "提示：2027 年未开设本课。参考往年标准：项目作业 ≥ 15/30 且期末考试 ≥ 35/70。",
  },
  INFO30006: {
    handbookYear: "2027",
    hurdleNoteEn: "No standalone exam hurdle listed in 2027 Handbook (Group Report 40% + Mid-Sem Test 20% + Open-Book Exam 40%).",
    hurdleNoteZh: "2027 为小组报告 40% + 期中测试 20% + 开卷期末 40%，未列独立期末 Hurdle，总评 ≥ 50% 通过。",
  },
  COMP30018: {
    handbookYear: "Archived",
    hurdleNoteEn: "No longer available in 2026/2027 Handbook. Historical reference template shown.",
    hurdleNoteZh: "提示：本课在 2026/2027 Handbook 已停开，当前为历史参考模板。",
  },
  MAST30025: {
    handbookYear: "2027",
    hurdleNoteEn: "No standalone exam hurdle listed in 2027 Handbook (50% overall pass required).",
    hurdleNoteZh: "2027 Handbook 未列独立期末 Hurdle，总评 ≥ 50% 即可通过。",
  },
  ECON10004: {
    handbookYear: "2027",
    hurdleNoteEn: "Exam hurdle: must achieve ≥ 50% on the 2-hour Final Exam (50% weight).",
    hurdleNoteZh: "期末 Hurdle：2 小时期末考试 (占 50%) 必须达到 ≥ 50% 才能通过。",
  },
  ECON10003: {
    handbookYear: "2027",
    hurdleNoteEn: "Exam hurdle: must pass (≥ 50%) the 2-hour Final Exam (60% weight). Note: Summer Term combines the two assignments into one 20% task.",
    hurdleNoteZh: "期末 Hurdle：2 小时期末考试 (占 60%) 必须及格（≥ 50%）。注：Summer 学期两份作业合并为 1 份 20%。",
  },
  FNCE10002: {
    handbookYear: "2027",
    hurdleNoteEn: "Peer-review/Homework 15% + Mid-Sem Test 25% + Final Exam 60%. Final Exam pass hurdle applies (confirm on LMS).",
    hurdleNoteZh: "作业/互评 15% + 期中测试 25% + 期末考试 60%，期末考试通常需及格（具体以当学期 LMS 为准）。",
  },
  CMCE10002: {
    handbookYear: "2027",
    hurdleNoteEn: "Exam hurdle: must achieve a passing grade (≥ 50%) in the 2-hour Final Exam (50% weight).",
    hurdleNoteZh: "期末 Hurdle：2 小时期末考试 (占 50%) 必须及格（≥ 50%）。",
  },
  FLTV10010: {
    handbookYear: "2027",
    hurdleNoteEn: "2027 weights: Quizzes 20% + Visual Sequence & Audio 50% + Director's Statement 30%. Hurdles: must submit the audio presentation and attempt all tasks genuinely.",
    hurdleNoteZh: "2027 为 Quiz 20% + 视觉序列与音频陈述 50% + 导演阐述 30%；必须提交音频陈述且所有任务均需认真作答。",
  },
  EDUC10057: {
    handbookYear: "2027",
    hurdleNoteEn: "Attendance hurdle: minimum 70% attendance at tutorials throughout the teaching period.",
    hurdleNoteZh: "出勤 Hurdle：Tutorial 出勤率至少需达到 70%。",
  },
  CCDP10003: {
    handbookYear: "2027",
    hurdleNoteEn: "Two 50% assignments (no final exam); 50% overall pass required.",
    hurdleNoteZh: "两份各占 50% 的大作业（无期末考试），总评 ≥ 50% 通过。",
  },
  MUSI20150: {
    handbookYear: "2027",
    hurdleNoteEn: "2027 updated: Weekly Online Quizzes 50% + Mandatory On-Campus 2h Written Exam 50% (replaced old essay).",
    hurdleNoteZh: "2027 已更新：每周线上 Quiz 50% + 线下 2 小时笔试期末 50%（注意不再是旧版论文形式，需线下参考）。",
  },
  MUSI20206: {
    handbookYear: "2027",
    hurdleNoteEn: "2027 updated: Weekly Online Quizzes 50% + Mandatory On-Campus 2h Exam 50%. Submission hurdle: genuine attempt on all elements required.",
    hurdleNoteZh: "2027 已更新：每周线上 Quiz 50% + 线下 2 小时期末考 50%（需 Parkville 线下考试），所有评估均须完整提交。",
  },
  MUSI20149: {
    handbookYear: "2027",
    hurdleNoteEn: "2027 updated: Weekly Online Quizzes 50% + Mandatory On-Campus 2h Written Exam 50% (replaced old essay).",
    hurdleNoteZh: "2027 已更新：每周线上 Quiz 50% + 线下 2 小时笔试期末 50%（需线下考试）。",
  },
  MUSI20225: {
    handbookYear: "2027",
    hurdleNoteEn: "Submission hurdle: must submit a genuine attempt for both the 8 online reading annotations (50%) and 2,000-word Research Report (50%).",
    hurdleNoteZh: "提交 Hurdle：8 篇阅读批注 (50%) 与 2,000 字研究报告 (50%) 均须完整提交。",
  },
  FLTV20005: {
    handbookYear: "2027",
    hurdleNoteEn: "Submission hurdle: genuine attempt on both Pre-Visualisation Assignment (50%) and Mandatory On-Campus 2h Digital Exam (50%).",
    hurdleNoteZh: "提交 Hurdle：导演前期视觉作业 (50%) 与线下 2 小时数字机考 (50%) 均须完整作答提交。",
  },
  MUSI20164: {
    handbookYear: "2027",
    hurdleNoteEn: "Hurdles: ≥ 80% attendance at all scheduled classes AND genuine submission/completion of all assessment elements.",
    hurdleNoteZh: "双 Hurdle：所有课程出勤率 ≥ 80%，且课堂表现、小组演出与乐评均须完整完成。",
  },
  FLTV30022: {
    handbookYear: "2027",
    hurdleNoteEn: "Hurdles: ≥ 75% attendance at all scheduled classes AND genuine attempt submitted for all 5 assessment tasks.",
    hurdleNoteZh: "双 Hurdle：出勤率 ≥ 75%，且 5 项评估任务均须完整提交。",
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

export interface FinalMarkReverseResult {
  /** "final-exam" when all non-exam components are graded; "remaining" when other items are also ungraded. */
  mode: "final-exam" | "remaining";
  targetItemId?: string;
  targetItemName?: string;
  weight: number;
  maxScore: number;
  /** Implied percentage (may be < 0 or > 100 if targetTotal is mathematically out of range). */
  impliedPercent: number;
  /** Implied raw mark scaled to maxScore (e.g., 48 / 60). */
  impliedRawMark: number;
  isReachable: boolean;
  hurdleThreshold: number | null;
  wouldFailHurdle: boolean;
}

/**
 * Finds the primary Final Exam assessment item in a course's breakdown, if one exists.
 */
export function findFinalExamItem(
  items: AssessmentItem[]
): AssessmentItem | null {
  return (
    items.find((i) => i.isFinalExam) ??
    items.find((i) =>
      /final\s+exam|end[- ]of[- ]semester\s+exam|written\s+exam|\bexamination\b|\bexam\b/i.test(
        i.name
      )
    ) ??
    null
  );
}

/**
 * Reverse-calculates the implied Final Exam score (or remaining ungraded average)
 * from a known or target Final Subject Mark (0-100).
 * Matches UniMelb results release where students receive only their final subject mark
 * and want to back-calculate their unreleased Final Exam score.
 */
export function solveFinalExamFromTotal(
  items: AssessmentItem[],
  finalSubjectMark: number
): FinalMarkReverseResult | null {
  if (!Number.isFinite(finalSubjectMark) || finalSubjectMark < 0 || finalSubjectMark > 100) {
    return null;
  }

  const finalExam = findFinalExamItem(items);

  if (finalExam && finalExam.weight > 0) {
    let otherEarned = 0;
    let otherUngradedWeight = 0;

    for (const item of items) {
      if (item.id === finalExam.id) continue;
      const resolved =
        item.score !== null && typeof item.score === "number"
          ? item.score
          : computeAssessmentPercent(item.rawScore, item.maxScore);
      if (resolved !== null && !Number.isNaN(resolved)) {
        otherEarned += (resolved * item.weight) / 100;
      } else {
        otherUngradedWeight += item.weight;
      }
    }

    if (otherUngradedWeight < 0.01) {
      const impliedPercent = round1(
        ((finalSubjectMark - otherEarned) / finalExam.weight) * 100
      );
      const maxScore =
        finalExam.maxScore && finalExam.maxScore > 0 ? finalExam.maxScore : 100;
      const impliedRawMark = round1((impliedPercent / 100) * maxScore);
      const hurdleThreshold = finalExam.isHurdle
        ? (finalExam.hurdleThreshold ?? 50)
        : null;
      const isReachable = impliedPercent >= -0.05 && impliedPercent <= 100.05;
      const clampedPct = Math.max(0, Math.min(100, impliedPercent));
      const wouldFailHurdle =
        hurdleThreshold !== null && impliedPercent < hurdleThreshold;

      return {
        mode: "final-exam",
        targetItemId: finalExam.id,
        targetItemName: finalExam.name,
        weight: finalExam.weight,
        maxScore,
        impliedPercent: isReachable ? round1(clampedPct) : impliedPercent,
        impliedRawMark: isReachable
          ? round1((clampedPct / 100) * maxScore)
          : impliedRawMark,
        isReachable,
        hurdleThreshold,
        wouldFailHurdle,
      };
    }
  }

  // Fallback: solve across all remaining ungraded weight
  const summary = calculateAssessmentSummary(items);
  if (summary.remainingWeight < 0.01) {
    return null;
  }

  const impliedPercent = round1(
    ((finalSubjectMark - summary.earnedPoints) / summary.remainingWeight) * 100
  );
  const isReachable = impliedPercent >= -0.05 && impliedPercent <= 100.05;
  const clampedPct = Math.max(0, Math.min(100, impliedPercent));
  const highestHurdle =
    summary.ungradedHurdles.length > 0
      ? Math.max(...summary.ungradedHurdles.map((h) => h.hurdleThreshold ?? 50))
      : null;

  return {
    mode: "remaining",
    weight: summary.remainingWeight,
    maxScore: 100,
    impliedPercent: isReachable ? round1(clampedPct) : impliedPercent,
    impliedRawMark: isReachable ? round1(clampedPct) : impliedPercent,
    isReachable,
    hurdleThreshold: highestHurdle,
    wouldFailHurdle: highestHurdle !== null && impliedPercent < highestHurdle,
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
