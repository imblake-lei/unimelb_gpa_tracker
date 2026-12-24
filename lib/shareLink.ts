import type {
  Course,
  DegreePlan,
  GradeStatus,
  PlannedCourse,
  SemesterPressure,
} from "./types";

export const SHARE_QUERY_PARAM = "share";

export interface DecodedSharedPlan {
  name: string;
  hideScores: boolean;
  plan: DegreePlan;
}

type CompactCourseTuple = [
  code: string,
  semesterId: string,
  score: number | null,
  statusFlag: 0 | 1,
  id?: string,
  note?: string,
];

interface SharedPlanPayloadV1 {
  v: 1;
  n: string;
  h?: 1;
  o?: 1;
  e?: string[];
  w?: string[];
  wf?: string[];
  p?: Record<string, SemesterPressure>;
  c: CompactCourseTuple[];
  cu?: Course[];
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(token: string): Uint8Array | null {
  try {
    const normalized = token.replace(/-/g, "+").replace(/_/g, "/");
    const padded =
      normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    if (typeof atob === "function") {
      const binary = atob(padded);
      const out = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        out[i] = binary.charCodeAt(i);
      }
      return out;
    }
    return new Uint8Array(Buffer.from(padded, "base64"));
  } catch {
    return null;
  }
}

export function encodeSharedPlan(
  name: string,
  plan: DegreePlan,
  options?: { hideScores?: boolean }
): string {
  const hideScores = Boolean(options?.hideScores);
  const compactCourses: CompactCourseTuple[] = plan.plannedCourses.map(
    (item) => {
      const statusFlag: 0 | 1 = item.gradeStatus === "expected" ? 1 : 0;
      const score = hideScores ? null : item.score;
      const tuple: CompactCourseTuple = [
        item.courseCode,
        item.semesterId,
        score,
        statusFlag,
      ];
      if (item.id || item.note) {
        tuple.push(item.id ?? "");
      }
      if (item.note) {
        tuple.push(item.note);
      }
      return tuple;
    }
  );

  const payload: SharedPlanPayloadV1 = {
    v: 1,
    n: name.trim().slice(0, 40) || "Shared Plan",
    c: compactCourses,
  };

  if (hideScores) payload.h = 1;
  if (plan.allowOverload) payload.o = 1;
  if (plan.enabledOptionalSemesters.length > 0) {
    payload.e = plan.enabledOptionalSemesters;
  }
  if (plan.waivedCourses && plan.waivedCourses.length > 0) {
    payload.w = plan.waivedCourses;
  }
  if (plan.waivedPrereqFor && plan.waivedPrereqFor.length > 0) {
    payload.wf = plan.waivedPrereqFor;
  }
  if (plan.semesterPressure && Object.keys(plan.semesterPressure).length > 0) {
    payload.p = plan.semesterPressure;
  }
  if (plan.customCourses.length > 0) {
    payload.cu = plan.customCourses;
  }

  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeSharedPlan(token: string): DecodedSharedPlan | null {
  if (!token || typeof token !== "string") return null;
  const bytes = base64UrlToBytes(token.trim());
  if (!bytes) return null;

  try {
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<SharedPlanPayloadV1>;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.c)) {
      return null;
    }

    const plannedCourses: PlannedCourse[] = [];
    for (const raw of parsed.c) {
      if (!Array.isArray(raw) || raw.length < 4) continue;
      const [courseCode, semesterId, rawScore, statusFlag, rawId, rawNote] =
        raw;
      if (typeof courseCode !== "string" || typeof semesterId !== "string") {
        continue;
      }
      const score =
        typeof rawScore === "number" &&
        !Number.isNaN(rawScore) &&
        rawScore >= 0 &&
        rawScore <= 100
          ? rawScore
          : null;
      const gradeStatus: GradeStatus = statusFlag === 1 ? "expected" : "actual";
      const entry: PlannedCourse = {
        courseCode,
        semesterId,
        score,
        gradeStatus,
      };
      if (typeof rawId === "string" && rawId.trim().length > 0) {
        entry.id = rawId;
      }
      if (typeof rawNote === "string" && rawNote.trim().length > 0) {
        entry.note = rawNote.trim().slice(0, 240);
      }
      plannedCourses.push(entry);
    }

    const semesterPressure: Record<string, SemesterPressure> = {};
    if (parsed.p && typeof parsed.p === "object") {
      for (const [semId, level] of Object.entries(parsed.p)) {
        if (level === "light" || level === "moderate" || level === "heavy") {
          semesterPressure[semId] = level;
        }
      }
    }

    const plan: DegreePlan = {
      plannedCourses,
      enabledOptionalSemesters: Array.isArray(parsed.e)
        ? parsed.e.filter((s): s is string => typeof s === "string")
        : [],
      allowOverload: parsed.o === 1,
      customCourses: Array.isArray(parsed.cu) ? parsed.cu : [],
      waivedCourses: Array.isArray(parsed.w)
        ? parsed.w.filter((s): s is string => typeof s === "string")
        : [],
      waivedPrereqFor: Array.isArray(parsed.wf)
        ? parsed.wf.filter((s): s is string => typeof s === "string")
        : [],
      semesterPressure,
    };

    return {
      name:
        typeof parsed.n === "string" && parsed.n.trim().length > 0
          ? parsed.n.trim().slice(0, 40)
          : "Shared Plan",
      hideScores: parsed.h === 1,
      plan,
    };
  } catch {
    return null;
  }
}

export function buildShareUrl(baseUrl: string, token: string): string {
  try {
    const url = new URL(baseUrl);
    url.searchParams.set(SHARE_QUERY_PARAM, token);
    url.hash = "";
    return url.toString();
  } catch {
    const clean = baseUrl.split("?")[0].split("#")[0];
    return `${clean}?${SHARE_QUERY_PARAM}=${encodeURIComponent(token)}`;
  }
}

export function extractShareTokenFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search);
    const value = params.get(SHARE_QUERY_PARAM);
    return value && value.trim().length > 0 ? value.trim() : null;
  } catch {
    return null;
  }
}
