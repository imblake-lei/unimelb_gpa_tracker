import { getSemesterById } from "./semesters";
import type { Course, PlannedCourse } from "./types";
import { getPlannedItemKey } from "./types";

export type SubjectTrack = "cs" | "math" | "science-other" | "breadth";

export type ForecastScenario = "conservative" | "balanced" | "optimistic";

export interface TrackForecastStat {
  track: SubjectTrack;
  actualCredits: number;
  actualAvg: number | null;
  remainingCredits: number;
  actualSharePct: number;
  remainingSharePct: number;
  /** Empirical-Bayes shrunk expected average for future ungraded courses in this track. */
  predictedAvg: number;
}

export interface SemesterTrendPoint {
  semesterId: string;
  label: string;
  order: number;
  credits: number;
  average: number;
}

export interface CourseForecastEntry {
  itemKey: string;
  courseCode: string;
  courseName: string;
  semesterId: string;
  semesterOrder: number;
  track: SubjectTrack;
  credits: number;
  source: "actual" | "manual-expected" | "model-predicted";
  score: number;
  /** Breakdown components for model-predicted courses. */
  baseTrackScore?: number;
  trendAdjustment?: number;
}

export interface WamForecastResult {
  /** Whether the model actively predicted at least one ungraded future course. */
  hasModelPredictions: boolean;
  scenario: ForecastScenario;
  actualWam: number | null;
  actualGradedCredits: number;
  manualExpectedCredits: number;
  modelPredictedCredits: number;
  totalWamCredits: number;
  /** Headline Graduation WAM (blends actual + manual expected + model-predicted ungraded courses). */
  projectedWam: number | null;
  /** Difference between projectedWam and actualWam (positive = projected to rise). */
  deltaFromActual: number | null;
  /** Estimated plausible range (Conservative ~ Optimistic) accounting for score variance & remaining credits. */
  rangeLow: number | null;
  rangeHigh: number | null;
  /** Credit-weighted recency-biased baseline across actual marks. */
  recencyWeightedBaseline: number | null;
  /** Shrunk semester-over-semester slope (points per semester); 0 when < 2 semesters graded. */
  trendSlopePerSemester: number;
  trendDirection: "up" | "down" | "flat";
  /** Estimated net impact on projectedWam from subject mix shift vs actual WAM. */
  mixEffectPoints: number;
  /** Estimated net impact on projectedWam from semester trajectory vs actual WAM. */
  trendEffectPoints: number;
  semesterHistory: SemesterTrendPoint[];
  trackStats: TrackForecastStat[];
  courseForecasts: CourseForecastEntry[];
}

export function getSubjectTrack(course: Course): SubjectTrack {
  if (course.category === "Breadth") return "breadth";
  if (/^(COMP|SWEN|INFO)/i.test(course.code)) return "cs";
  if (/^(MAST|DATA|STAT|BUSA)/i.test(course.code)) return "math";
  return "science-other";
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

const SCENARIO_PARAMS: Record<
  ForecastScenario,
  {
    recencyLambda: number;
    trendMultiplier: number;
    trendDecay: number;
    maxTrendShift: number;
    priorWeightCourses: number;
  }
> = {
  conservative: {
    recencyLambda: 0.88,
    trendMultiplier: 0.15,
    trendDecay: 0.45,
    maxTrendShift: 2.5,
    priorWeightCourses: 2.0,
  },
  balanced: {
    recencyLambda: 0.72,
    trendMultiplier: 1.0,
    trendDecay: 0.55,
    maxTrendShift: 7.0,
    priorWeightCourses: 1.5,
  },
  optimistic: {
    recencyLambda: 0.62,
    trendMultiplier: 1.35,
    trendDecay: 0.65,
    maxTrendShift: 10.0,
    priorWeightCourses: 1.2,
  },
};

/**
 * Multi-factor Graduation WAM Forecasting Engine for UniMelb BSc (CS):
 *
 * 1. Subject-Track Empirical Bayes Shrinkage:
 *    Learns per-track performance (CS / Math / Other Science / Breadth) shrunk toward the
 *    recency-weighted baseline so small samples don't overfit, while accurately capturing
 *    composition shifts (e.g., CS share rising in Year 2-3 while Breadth share drops).
 * 2. Damped Semester Trajectory (Momentum):
 *    Fits a credit-weighted trend across chronologically ordered completed semesters,
 *    shrunk by sample reliability and exponentially damped over future semesters.
 * 3. Hybrid Respect for Manual Expected Marks:
 *    Explicit user-entered expected marks are preserved verbatim; only ungraded future
 *    WAM-eligible courses are filled by the forecast model.
 * 4. Uncertainty Band:
 *    Computes a plausible [rangeLow, rangeHigh] interval from historical score dispersion
 *    and remaining ungraded credit share.
 */
export function calculateWamForecast(
  plannedCourses: PlannedCourse[],
  courseCatalog: Course[],
  scenario: ForecastScenario = "balanced"
): WamForecastResult {
  const params = SCENARIO_PARAMS[scenario];
  const courseMap = new Map<string, Course>();
  for (const c of courseCatalog) {
    courseMap.set(c.code, c);
  }

  interface ResolvedPlanned {
    planned: PlannedCourse;
    itemKey: string;
    course: Course;
    track: SubjectTrack;
    semesterOrder: number;
    semesterLabel: string;
    hasValidScore: boolean;
  }

  const resolved: ResolvedPlanned[] = [];
  for (const planned of plannedCourses) {
    const course = courseMap.get(planned.courseCode);
    if (!course || course.isPassFail) continue;
    const sem = getSemesterById(planned.semesterId);
    const hasValidScore =
      planned.score !== null &&
      typeof planned.score === "number" &&
      !Number.isNaN(planned.score) &&
      planned.score >= 0 &&
      planned.score <= 100;

    resolved.push({
      planned,
      itemKey: getPlannedItemKey(planned),
      course,
      track: getSubjectTrack(course),
      semesterOrder: sem?.order ?? 99,
      semesterLabel: sem?.label ?? planned.semesterId,
      hasValidScore,
    });
  }

  const actualItems = resolved.filter(
    (r) => r.hasValidScore && r.planned.gradeStatus === "actual"
  );
  const manualExpectedItems = resolved.filter(
    (r) => r.hasValidScore && r.planned.gradeStatus === "expected"
  );
  const ungradedItems = resolved.filter((r) => !r.hasValidScore);

  const actualGradedCredits = actualItems.reduce(
    (sum, r) => sum + r.course.credits,
    0
  );
  const actualWeightedSum = actualItems.reduce(
    (sum, r) => sum + (r.planned.score as number) * r.course.credits,
    0
  );
  const actualWam =
    actualGradedCredits > 0 ? actualWeightedSum / actualGradedCredits : null;

  const manualExpectedCredits = manualExpectedItems.reduce(
    (sum, r) => sum + r.course.credits,
    0
  );
  const manualExpectedWeightedSum = manualExpectedItems.reduce(
    (sum, r) => sum + (r.planned.score as number) * r.course.credits,
    0
  );

  // If there are NO actual marks yet, fall back cleanly to manual expected marks (cannot extrapolate from 0 history)
  if (actualItems.length === 0) {
    const manualProjected =
      manualExpectedCredits > 0
        ? manualExpectedWeightedSum / manualExpectedCredits
        : null;
    const courseForecasts: CourseForecastEntry[] = manualExpectedItems
      .slice()
      .sort((a, b) => a.semesterOrder - b.semesterOrder)
      .map((r) => ({
        itemKey: r.itemKey,
        courseCode: r.course.code,
        courseName: r.course.name,
        semesterId: r.planned.semesterId,
        semesterOrder: r.semesterOrder,
        track: r.track,
        credits: r.course.credits,
        source: "manual-expected",
        score: r.planned.score as number,
      }));

    return {
      hasModelPredictions: false,
      scenario,
      actualWam: null,
      actualGradedCredits: 0,
      manualExpectedCredits,
      modelPredictedCredits: 0,
      totalWamCredits: manualExpectedCredits,
      projectedWam: manualProjected,
      deltaFromActual: null,
      rangeLow: manualProjected,
      rangeHigh: manualProjected,
      recencyWeightedBaseline: null,
      trendSlopePerSemester: 0,
      trendDirection: "flat",
      mixEffectPoints: 0,
      trendEffectPoints: 0,
      semesterHistory: [],
      trackStats: [],
      courseForecasts,
    };
  }

  // Step 1: Chronological semester history for actual marks
  const semAgg = new Map<
    string,
    { label: string; order: number; credits: number; weightedSum: number }
  >();
  for (const r of actualItems) {
    const cur = semAgg.get(r.planned.semesterId) ?? {
      label: r.semesterLabel,
      order: r.semesterOrder,
      credits: 0,
      weightedSum: 0,
    };
    cur.credits += r.course.credits;
    cur.weightedSum += (r.planned.score as number) * r.course.credits;
    semAgg.set(r.planned.semesterId, cur);
  }

  const semesterHistory: SemesterTrendPoint[] = Array.from(semAgg.entries())
    .map(([semesterId, agg]) => ({
      semesterId,
      label: agg.label,
      order: agg.order,
      credits: agg.credits,
      average: round2(agg.weightedSum / agg.credits),
    }))
    .sort((a, b) => a.order - b.order);

  const semRankMap = new Map<string, number>();
  semesterHistory.forEach((s, idx) => semRankMap.set(s.semesterId, idx));
  const latestCompletedRank = semesterHistory.length - 1;
  const latestCompletedOrder =
    semesterHistory[semesterHistory.length - 1].order;

  // Step 2: Recency-weighted global baseline
  let recencyNum = 0;
  let recencyDen = 0;
  for (const r of actualItems) {
    const rank = semRankMap.get(r.planned.semesterId) ?? latestCompletedRank;
    const age = latestCompletedRank - rank;
    const w = Math.pow(params.recencyLambda, age) * r.course.credits;
    recencyNum += (r.planned.score as number) * w;
    recencyDen += w;
  }
  const recencyWeightedBaseline =
    recencyDen > 0 ? recencyNum / recencyDen : (actualWam as number);

  // Step 3: Damped semester trajectory (credit-weighted linear regression across completed semesters)
  let shrunkSlope = 0;
  if (semesterHistory.length >= 2) {
    const K = semesterHistory.length;
    let totalW = 0;
    let meanX = 0;
    let meanY = 0;
    for (let i = 0; i < K; i++) {
      const w = semesterHistory[i].credits;
      totalW += w;
      meanX += i * w;
      meanY += semesterHistory[i].average * w;
    }
    meanX /= totalW;
    meanY /= totalW;

    let covXY = 0;
    let varX = 0;
    for (let i = 0; i < K; i++) {
      const w = semesterHistory[i].credits;
      const dx = i - meanX;
      covXY += w * dx * (semesterHistory[i].average - meanY);
      varX += w * dx * dx;
    }

    if (varX > 0) {
      const rawSlope = covXY / varX;
      // Reliability shrinkage: 2 semesters -> 0.50, 3 -> 0.67, 4 -> 0.75
      const reliability = (K - 1) / K;
      const clampedRaw = clamp(rawSlope * reliability, -6.5, 6.5);
      shrunkSlope = round2(clampedRaw * params.trendMultiplier);
      // In optimistic mode, give a mild positive nudge if flat/positive; never punish upward momentum
      if (scenario === "optimistic" && shrunkSlope >= 0) {
        shrunkSlope = Math.min(8.0, round2(shrunkSlope + 1.0));
      }
    }
  } else if (scenario === "optimistic") {
    shrunkSlope = 1.5;
  }

  const trendDirection: "up" | "down" | "flat" =
    shrunkSlope >= 0.4 ? "up" : shrunkSlope <= -0.4 ? "down" : "flat";

  // Step 4: Per-track Empirical Bayes averages (CS / Math / Other Science / Breadth)
  const ALL_TRACKS: SubjectTrack[] = ["cs", "math", "science-other", "breadth"];
  const trackPredictedMap = new Map<SubjectTrack, number>();
  const trackStats: TrackForecastStat[] = [];

  const totalRemainingCreditsAll = ungradedItems.reduce(
    (sum, r) => sum + r.course.credits,
    0
  );

  for (const track of ALL_TRACKS) {
    const actualInTrack = actualItems.filter((r) => r.track === track);
    const remInTrack = ungradedItems.filter((r) => r.track === track);

    const trackActualCredits = actualInTrack.reduce(
      (sum, r) => sum + r.course.credits,
      0
    );
    const trackRemCredits = remInTrack.reduce(
      (sum, r) => sum + r.course.credits,
      0
    );

    let trackActualAvg: number | null = null;
    if (trackActualCredits > 0) {
      const sumWeighted = actualInTrack.reduce(
        (sum, r) => sum + (r.planned.score as number) * r.course.credits,
        0
      );
      trackActualAvg = sumWeighted / trackActualCredits;
    }

    // Recency-weighted average within this track (for more up-to-date track ability)
    let trackRecencyAvg = recencyWeightedBaseline;
    if (actualInTrack.length > 0) {
      let tNum = 0;
      let tDen = 0;
      for (const r of actualInTrack) {
        const rank = semRankMap.get(r.planned.semesterId) ?? latestCompletedRank;
        const age = latestCompletedRank - rank;
        const w = Math.pow(params.recencyLambda, age) * r.course.credits;
        tNum += (r.planned.score as number) * w;
        tDen += w;
      }
      const rawTrackAvg = tDen > 0 ? tNum / tDen : recencyWeightedBaseline;
      const nEquivalent = trackActualCredits / 12.5;
      const m = params.priorWeightCourses;
      trackRecencyAvg =
        (nEquivalent * rawTrackAvg + m * recencyWeightedBaseline) /
        (nEquivalent + m);
    }

    trackPredictedMap.set(track, trackRecencyAvg);

    if (trackActualCredits > 0 || trackRemCredits > 0) {
      trackStats.push({
        track,
        actualCredits: trackActualCredits,
        actualAvg: trackActualAvg !== null ? round1(trackActualAvg) : null,
        remainingCredits: trackRemCredits,
        actualSharePct:
          actualGradedCredits > 0
            ? Math.round((trackActualCredits / actualGradedCredits) * 100)
            : 0,
        remainingSharePct:
          totalRemainingCreditsAll > 0
            ? Math.round((trackRemCredits / totalRemainingCreditsAll) * 100)
            : 0,
        predictedAvg: round1(trackRecencyAvg),
      });
    }
  }

  // Step 5: Compute future semester steps for ungraded items
  const futureUniqueOrders = Array.from(
    new Set(
      ungradedItems
        .map((r) => r.semesterOrder)
        .filter((o) => o > latestCompletedOrder)
    )
  ).sort((a, b) => a - b);
  const futureStepMap = new Map<number, number>();
  futureUniqueOrders.forEach((order, idx) => futureStepMap.set(order, idx + 1));

  const computeDampedShift = (semesterOrder: number): number => {
    if (Math.abs(shrunkSlope) < 0.01) return 0;
    const step =
      semesterOrder > latestCompletedOrder
        ? (futureStepMap.get(semesterOrder) ?? 1)
        : 0;
    if (step <= 0) return 0;

    let cumulative = 0;
    for (let t = 1; t <= step; t++) {
      cumulative += Math.pow(params.trendDecay, t);
    }
    return clamp(
      shrunkSlope * cumulative,
      -params.maxTrendShift,
      params.maxTrendShift
    );
  };

  // Step 6: Produce per-course forecasts and aggregate final Projected WAM
  let modelPredictedCredits = 0;
  let modelPredictedWeightedSum = 0;
  let modelBaseOnlyWeightedSum = 0;
  let trendWeightedContribution = 0;

  const courseForecasts: CourseForecastEntry[] = [];

  for (const r of actualItems) {
    courseForecasts.push({
      itemKey: r.itemKey,
      courseCode: r.course.code,
      courseName: r.course.name,
      semesterId: r.planned.semesterId,
      semesterOrder: r.semesterOrder,
      track: r.track,
      credits: r.course.credits,
      source: "actual",
      score: r.planned.score as number,
    });
  }

  for (const r of manualExpectedItems) {
    courseForecasts.push({
      itemKey: r.itemKey,
      courseCode: r.course.code,
      courseName: r.course.name,
      semesterId: r.planned.semesterId,
      semesterOrder: r.semesterOrder,
      track: r.track,
      credits: r.course.credits,
      source: "manual-expected",
      score: r.planned.score as number,
    });
  }

  for (const r of ungradedItems) {
    const baseTrack =
      trackPredictedMap.get(r.track) ?? recencyWeightedBaseline;
    const trendAdj = computeDampedShift(r.semesterOrder);
    const predictedScore = round1(clamp(baseTrack + trendAdj, 45, 96));

    modelPredictedCredits += r.course.credits;
    modelPredictedWeightedSum += predictedScore * r.course.credits;
    modelBaseOnlyWeightedSum += baseTrack * r.course.credits;
    trendWeightedContribution += (predictedScore - baseTrack) * r.course.credits;

    courseForecasts.push({
      itemKey: r.itemKey,
      courseCode: r.course.code,
      courseName: r.course.name,
      semesterId: r.planned.semesterId,
      semesterOrder: r.semesterOrder,
      track: r.track,
      credits: r.course.credits,
      source: "model-predicted",
      score: predictedScore,
      baseTrackScore: round1(baseTrack),
      trendAdjustment: round1(predictedScore - baseTrack),
    });
  }

  courseForecasts.sort((a, b) => a.semesterOrder - b.semesterOrder);

  const totalWamCredits =
    actualGradedCredits + manualExpectedCredits + modelPredictedCredits;
  const totalWeightedSum =
    actualWeightedSum + manualExpectedWeightedSum + modelPredictedWeightedSum;

  const projectedWam =
    totalWamCredits > 0 ? totalWeightedSum / totalWamCredits : actualWam;

  const deltaFromActual =
    projectedWam !== null && actualWam !== null
      ? round2(projectedWam - actualWam)
      : null;

  // Attribution decomposition (mix & recency effect vs forward trend effect)
  const totalWithoutTrend =
    actualWeightedSum + manualExpectedWeightedSum + modelBaseOnlyWeightedSum;
  const projectedWithoutTrend =
    totalWamCredits > 0 ? totalWithoutTrend / totalWamCredits : actualWam;
  const mixEffectPoints =
    projectedWithoutTrend !== null && actualWam !== null
      ? round2(projectedWithoutTrend - actualWam)
      : 0;
  const trendEffectPoints =
    totalWamCredits > 0
      ? round2(trendWeightedContribution / totalWamCredits)
      : 0;

  // Step 7: Confidence / plausibility interval based on actual score dispersion & remaining share
  let rangeLow = projectedWam;
  let rangeHigh = projectedWam;
  if (projectedWam !== null && modelPredictedCredits > 0) {
    const meanAct = actualWam as number;
    const variance =
      actualItems.length > 1
        ? actualItems.reduce(
            (sum, r) => sum + Math.pow((r.planned.score as number) - meanAct, 2),
            0
          ) /
          (actualItems.length - 1)
        : 36; // default stdDev ~6 when only 1 course graded
    const stdDev = clamp(Math.sqrt(variance), 3.5, 11.5);
    const remainingShare = modelPredictedCredits / totalWamCredits;
    const nRemCourses = Math.max(1, ungradedItems.length);
    // Combine sampling error with structural semester uncertainty
    const remUncertainty =
      (stdDev / Math.sqrt(nRemCourses)) * 1.35 + 1.8;
    const halfWidth = clamp(remUncertainty * remainingShare, 0.8, 6.5);
    rangeLow = round2(clamp(projectedWam - halfWidth, 0, 100));
    rangeHigh = round2(clamp(projectedWam + halfWidth, 0, 100));
  }

  return {
    hasModelPredictions: ungradedItems.length > 0,
    scenario,
    actualWam,
    actualGradedCredits,
    manualExpectedCredits,
    modelPredictedCredits,
    totalWamCredits,
    projectedWam: projectedWam !== null ? round2(projectedWam) : null,
    deltaFromActual,
    rangeLow: rangeLow !== null ? round2(rangeLow) : null,
    rangeHigh: rangeHigh !== null ? round2(rangeHigh) : null,
    recencyWeightedBaseline: round2(recencyWeightedBaseline),
    trendSlopePerSemester: shrunkSlope,
    trendDirection,
    mixEffectPoints,
    trendEffectPoints,
    semesterHistory,
    trackStats,
    courseForecasts,
  };
}
