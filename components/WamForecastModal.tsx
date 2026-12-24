"use client";

import { useEffect } from "react";
import {
  X,
  TrendingUp,
  TrendingDown,
  Minus,
  Sparkles,
  BarChart3,
  Layers,
  Wand2,
} from "lucide-react";
import type {
  ForecastScenario,
  SubjectTrack,
  WamForecastResult,
} from "@/lib/wamForecast";
import { getUnimelbGrade } from "@/lib/wam";
import type { Locale } from "@/lib/i18n";

interface WamForecastModalProps {
  locale: Locale;
  forecast: WamForecastResult;
  scenario: ForecastScenario;
  onChangeScenario: (scenario: ForecastScenario) => void;
  onApplyPredictionsToBoard: () => void;
  onClose: () => void;
}

function getTrackLabel(track: SubjectTrack, locale: Locale): string {
  if (locale === "zh") {
    switch (track) {
      case "cs":
        return "CS / 计算机";
      case "math":
        return "Math / 数学统计";
      case "science-other":
        return "其他 Science";
      case "breadth":
        return "Breadth / 通识";
    }
  }
  switch (track) {
    case "cs":
      return "CS / Computing";
    case "math":
      return "Math & Stats";
    case "science-other":
      return "Other Science";
    case "breadth":
      return "Breadth";
  }
}

function getTrackBadgeClass(track: SubjectTrack): string {
  switch (track) {
    case "cs":
      return "bg-[#094183]/10 text-[#094183]";
    case "math":
      return "bg-indigo-50 text-indigo-700";
    case "science-other":
      return "bg-sky-50 text-sky-700";
    case "breadth":
      return "bg-stone-100 text-stone-600";
  }
}

function formatSigned(val: number): string {
  if (Math.abs(val) < 0.05) return "0.00";
  return `${val > 0 ? "+" : ""}${val.toFixed(2)}`;
}

export function WamForecastModal({
  locale,
  forecast,
  scenario,
  onChangeScenario,
  onApplyPredictionsToBoard,
  onClose,
}: WamForecastModalProps) {
  const isZh = locale === "zh";

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);
  const projectedGrade = getUnimelbGrade(forecast.projectedWam);
  const actualGrade = getUnimelbGrade(forecast.actualWam);
  const predictedCourses = forecast.courseForecasts.filter(
    (c) => c.source === "model-predicted"
  );

  // Build plain-language explanation of the subject-mix driver
  const mixInsight = (() => {
    const cs = forecast.trackStats.find((s) => s.track === "cs");
    const breadth = forecast.trackStats.find((s) => s.track === "breadth");
    if (
      cs &&
      breadth &&
      cs.actualAvg !== null &&
      breadth.actualAvg !== null &&
      cs.actualAvg > breadth.actualAvg + 2 &&
      cs.remainingSharePct > cs.actualSharePct + 5
    ) {
      return isZh
        ? `你擅长的 CS 课程均分 (${cs.actualAvg}) 高于 Breadth (${breadth.actualAvg})，且后续 CS 占比从 ${cs.actualSharePct}% 提升至 ${cs.remainingSharePct}%，结构上会拉高毕业 WAM。`
        : `Your CS average (${cs.actualAvg}) outpaces Breadth (${breadth.actualAvg}), and CS rises from ${cs.actualSharePct}% to ${cs.remainingSharePct}% of remaining credits — lifting your projected WAM.`;
    }
    if (forecast.mixEffectPoints >= 0.4) {
      return isZh
        ? "后续课程中你得分更高的学科类别占比上升（叠加近期加权基线），带来正向预测拉升。"
        : "Your stronger subject tracks make up a larger share of remaining credits, lifting the forecast.";
    }
    if (forecast.mixEffectPoints <= -0.4) {
      return isZh
        ? "后续课程中相对弱势学科的占比略高于已修阶段，模型已做保守下调。"
        : "Tracks with lower historical marks represent a higher share of remaining credits.";
    }
    return isZh
      ? "各学科后续占比与已修阶段较为均衡，预测主要依据近期加权均分与学期走势。"
      : "Remaining subject mix is balanced relative to completed coursework.";
  })();

  const scenarioOptions: Array<{ id: ForecastScenario; label: string }> = [
    { id: "conservative", label: isZh ? "保守" : "Conservative" },
    { id: "balanced", label: isZh ? "智能均衡" : "Balanced" },
    { id: "optimistic", label: isZh ? "进取" : "Optimistic" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-obsidian-modal=""
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-t-3xl border border-black/[0.08] bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
              <Sparkles className="h-4 w-4 text-[#094183]" />
              {isZh
                ? "毕业 WAM 智能预测模型"
                : "Graduation WAM Forecast Model"}
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              {isZh
                ? "综合学期上升/下降走势、各学科历史强弱与后续选课占比，自动推算未出分课程表现"
                : "Combines semester trajectory, subject-track shrinkage (CS/Math/Breadth), and remaining course mix"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-stone-100 p-0.5">
              {scenarioOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeScenario(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
                    scenario === opt.id
                      ? "bg-white text-[#094183] shadow-xs"
                      : "text-stone-500 hover:text-stone-800"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Headline Summary Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
              <span className="text-[11px] font-medium text-stone-500">
                {isZh ? "当前实际 WAM" : "Current Actual WAM"}
              </span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-stone-900">
                  {forecast.actualWam !== null
                    ? forecast.actualWam.toFixed(2)
                    : "—"}
                </span>
                {actualGrade && (
                  <span className="rounded bg-stone-200/80 px-1.5 py-0.5 text-[10px] font-bold text-stone-700">
                    {actualGrade}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-stone-500 tabular-nums">
                {forecast.actualGradedCredits}{" "}
                {isZh ? "学分已出实际分" : "pts actual graded"}
              </p>
            </div>

            <div className="rounded-xl border border-[#094183]/20 bg-white p-3.5 shadow-[0_1px_2px_rgba(9,65,131,0.04)]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#094183]">
                  {isZh ? "模型预测毕业 WAM" : "Modeled Graduation WAM"}
                </span>
                {forecast.deltaFromActual !== null &&
                  Math.abs(forecast.deltaFromActual) >= 0.05 && (
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        forecast.deltaFromActual > 0
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {forecast.deltaFromActual > 0 ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : (
                        <TrendingDown className="h-3 w-3" />
                      )}
                      {formatSigned(forecast.deltaFromActual)}
                    </span>
                  )}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-[#094183]">
                  {forecast.projectedWam !== null
                    ? forecast.projectedWam.toFixed(2)
                    : "—"}
                </span>
                {projectedGrade && (
                  <span className="rounded bg-[#094183] px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {projectedGrade}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-stone-500 tabular-nums">
                {isZh ? "涵盖" : "Across"} {forecast.totalWamCredits}{" "}
                {isZh ? "计分学分" : "WAM-eligible pts"}
              </p>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-3.5">
              <span className="text-[11px] font-medium text-stone-500">
                {isZh ? "合理波动区间" : "Plausible Range"}
              </span>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-bold tabular-nums text-stone-800">
                  {forecast.rangeLow !== null && forecast.rangeHigh !== null
                    ? `${forecast.rangeLow.toFixed(1)} – ${forecast.rangeHigh.toFixed(1)}`
                    : "—"}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-stone-500 tabular-nums">
                {isZh
                  ? `模型自动补算 ${forecast.modelPredictedCredits} 学分`
                  : `${forecast.modelPredictedCredits} pts model-predicted`}
                {forecast.manualExpectedCredits > 0
                  ? isZh
                    ? ` · 手动预估 ${forecast.manualExpectedCredits} 学分`
                    : ` · ${forecast.manualExpectedCredits} manual`
                  : ""}
              </p>
            </div>
          </div>

          {/* Two Driver Cards: Semester Trajectory & Subject Mix */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Driver 1: Semester Trajectory */}
            <div className="rounded-xl border border-stone-200 bg-white p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                  <BarChart3 className="h-3.5 w-3.5 text-[#094183]" />
                  {isZh ? "① 学期走势与动量" : "1. Semester Trajectory"}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                    forecast.trendEffectPoints > 0.1
                      ? "bg-emerald-50 text-emerald-700"
                      : forecast.trendEffectPoints < -0.1
                        ? "bg-rose-50 text-rose-700"
                        : "bg-stone-100 text-stone-600"
                  }`}
                >
                  {isZh ? "走势贡献 " : "Trend "}
                  {formatSigned(forecast.trendEffectPoints)}
                </span>
              </div>

              {forecast.semesterHistory.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {forecast.semesterHistory.map((pt) => {
                    const barPct = Math.max(8, Math.min(100, pt.average));
                    return (
                      <div
                        key={pt.semesterId}
                        className="flex items-center gap-2 text-xs"
                      >
                        <span className="w-16 shrink-0 font-mono text-[11px] font-semibold text-stone-600">
                          {pt.semesterId}
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#094183] to-[#2563eb]"
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                        <span className="w-12 text-right font-bold tabular-nums text-stone-800">
                          {pt.average.toFixed(1)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 text-xs text-stone-400">
                  {isZh
                    ? "录入实际成绩后将自动拟合学期走势。"
                    : "Enter actual marks to compute semester trajectory."}
                </p>
              )}

              <p className="mt-3 flex items-center gap-1 text-[11px] text-stone-500">
                {forecast.trendDirection === "up" ? (
                  <TrendingUp className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : forecast.trendDirection === "down" ? (
                  <TrendingDown className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                ) : (
                  <Minus className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                )}
                <span>
                  {forecast.semesterHistory.length < 2
                    ? isZh
                      ? "目前仅 1 个已出分学期，暂按平稳走势估算，后续学期越多走势越准。"
                      : "Only 1 completed semester so far — trajectory activates once 2+ terms are graded."
                    : forecast.trendDirection === "up"
                      ? isZh
                        ? `呈明显上升势头（衰减斜率 +${forecast.trendSlopePerSemester.toFixed(1)} 分/学期），后续逐学期温和衰减。`
                        : `Upward momentum (+${forecast.trendSlopePerSemester.toFixed(1)} pts/term, damped smoothly over future terms).`
                      : forecast.trendDirection === "down"
                        ? isZh
                          ? `近期略有回落（衰减斜率 ${forecast.trendSlopePerSemester.toFixed(1)} 分/学期），模型已做谨慎折减。`
                          : `Slight downward slope (${forecast.trendSlopePerSemester.toFixed(1)} pts/term, conservatively damped).`
                        : isZh
                          ? "各学期表现总体稳定，走势平稳延续。"
                          : "Consistent performance across terms — steady baseline projected."}
                </span>
              </p>
            </div>

            {/* Driver 2: Subject Mix & Empirical Bayes Track Strength */}
            <div className="rounded-xl border border-stone-200 bg-white p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                  <Layers className="h-3.5 w-3.5 text-[#094183]" />
                  {isZh ? "② 学科强弱与结构变化" : "2. Subject Mix & Track Strength"}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                    forecast.mixEffectPoints > 0.1
                      ? "bg-emerald-50 text-emerald-700"
                      : forecast.mixEffectPoints < -0.1
                        ? "bg-rose-50 text-rose-700"
                        : "bg-stone-100 text-stone-600"
                  }`}
                >
                  {isZh ? "基线+结构 " : "Mix "}
                  {formatSigned(forecast.mixEffectPoints)}
                </span>
              </div>

              {forecast.trackStats.length > 0 ? (
                <div className="mt-2.5 overflow-hidden rounded-lg border border-stone-100">
                  <div className="grid grid-cols-12 bg-stone-50 px-2.5 py-1.5 text-[10px] font-semibold text-stone-500">
                    <div className="col-span-4">{isZh ? "学科类别" : "Track"}</div>
                    <div className="col-span-2 text-right">
                      {isZh ? "已修均分" : "Actual"}
                    </div>
                    <div className="col-span-4 text-center">
                      {isZh ? "占比变化" : "Share Shift"}
                    </div>
                    <div className="col-span-2 text-right">
                      {isZh ? "后续预估" : "Est."}
                    </div>
                  </div>
                  <div className="divide-y divide-stone-100 text-[11px]">
                    {forecast.trackStats.map((stat) => (
                      <div
                        key={stat.track}
                        className="grid grid-cols-12 items-center px-2.5 py-1.5"
                      >
                        <div className="col-span-4">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${getTrackBadgeClass(
                              stat.track
                            )}`}
                          >
                            {getTrackLabel(stat.track, locale)}
                          </span>
                        </div>
                        <div className="col-span-2 text-right font-semibold tabular-nums text-stone-700">
                          {stat.actualAvg !== null ? stat.actualAvg.toFixed(1) : "—"}
                        </div>
                        <div className="col-span-4 text-center text-[10px] tabular-nums text-stone-500">
                          {stat.actualSharePct}% →{" "}
                          <strong className="text-stone-800">
                            {stat.remainingSharePct}%
                          </strong>
                        </div>
                        <div className="col-span-2 text-right font-bold tabular-nums text-[#094183]">
                          {stat.predictedAvg.toFixed(1)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <p className="mt-2.5 text-[11px] leading-relaxed text-stone-500">
                {mixInsight}
              </p>
            </div>
          </div>

          {/* Per-Course Predicted Marks Table */}
          {predictedCourses.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-stone-200">
              <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50 px-3.5 py-2">
                <span className="text-xs font-bold text-stone-700">
                  {isZh
                    ? `未出分课程逐科预估（${predictedCourses.length} 门）`
                    : `Per-Course Model Estimates (${predictedCourses.length} ungraded)`}
                </span>
                <span className="text-[11px] text-stone-400">
                  {isZh
                    ? "手动填过预期分的课程不受影响"
                    : "Manual expected scores are always preserved"}
                </span>
              </div>
              <div className="max-h-48 divide-y divide-stone-100 overflow-y-auto">
                {predictedCourses.map((entry) => (
                  <div
                    key={entry.itemKey}
                    className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs hover:bg-stone-50/70"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-14 shrink-0 font-mono text-[10px] font-semibold text-stone-400">
                        {entry.semesterId}
                      </span>
                      <span className="font-mono font-bold text-stone-800">
                        {entry.courseCode}
                      </span>
                      <span className="truncate text-stone-600">
                        {entry.courseName}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 tabular-nums">
                      {entry.baseTrackScore !== undefined && (
                        <span className="hidden text-[10px] text-stone-400 sm:inline">
                          {isZh ? "学科基线" : "Track"} {entry.baseTrackScore}
                          {entry.trendAdjustment &&
                          Math.abs(entry.trendAdjustment) >= 0.1
                            ? ` ${entry.trendAdjustment > 0 ? "+" : ""}${entry.trendAdjustment}`
                            : ""}
                        </span>
                      )}
                      <span className="rounded-md bg-[#094183]/10 px-2 py-0.5 font-bold text-[#094183]">
                        ~{entry.score.toFixed(1)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 bg-stone-50/60 px-5 py-3">
          {predictedCourses.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                onApplyPredictionsToBoard();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#094183]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#094183] transition-colors hover:bg-[#094183]/5"
            >
              <Wand2 className="h-3.5 w-3.5" />
              {isZh
                ? "一键填入所有空课程作为预期分（可再单独微调）"
                : "Fill estimates into ungraded cards (editable)"}
            </button>
          ) : (
            <span className="text-[11px] text-stone-400">
              {isZh
                ? "所有计分课程均已有实际分或手动预期分"
                : "All WAM-eligible courses already have actual or manual expected scores"}
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-stone-900 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-stone-800"
          >
            {isZh ? "完成" : "Done"}
          </button>
        </div>
      </div>
    </div>
  );
}
