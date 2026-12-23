"use client";

import { useMemo, useRef, useState } from "react";
import {
  GraduationCap,
  TrendingUp,
  TrendingDown,
  BookOpen,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  RotateCcw,
  Download,
  Upload,
  X,
  Target,
  Languages,
} from "lucide-react";
import type { WamSummary } from "@/lib/wam";
import { calculateTargetWamRequired, getUnimelbGrade } from "@/lib/wam";
import type { WamForecastResult } from "@/lib/wamForecast";
import type { ValidationResult } from "@/lib/validator";
import { UI_TEXT, type Locale } from "@/lib/i18n";

interface WamDashboardProps {
  locale: Locale;
  onToggleLocale: () => void;
  summary: WamSummary;
  forecast: WamForecastResult;
  onOpenForecastModal: () => void;
  validation: ValidationResult;
  hasPlannedCourses: boolean;
  onLoadDemoPlan: () => void;
  onClearPlan: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  statusNotice: { type: "success" | "error"; text: string } | null;
  onDismissNotice: () => void;
}

const TARGET_TOTAL_CREDITS = 300;

function formatWam(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

function getGradeBadgeStyle(grade: string | null): string {
  switch (grade) {
    case "H1":
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
    case "H2A":
      return "bg-sky-50 text-sky-700 border-sky-200/80";
    case "H2B":
      return "bg-blue-50 text-blue-700 border-blue-200/80";
    case "H3":
      return "bg-amber-50 text-amber-700 border-amber-200/80";
    case "P":
      return "bg-slate-100 text-slate-700 border-slate-200/80";
    case "N":
      return "bg-rose-50 text-rose-700 border-rose-200/80";
    default:
      return "bg-slate-100 text-slate-500 border-slate-200/80";
  }
}

export function WamDashboard({
  locale,
  onToggleLocale,
  summary,
  forecast,
  onOpenForecastModal,
  validation,
  hasPlannedCourses,
  onLoadDemoPlan,
  onClearPlan,
  onExportJson,
  onImportJson,
  statusNotice,
  onDismissNotice,
}: WamDashboardProps) {
  const t = UI_TEXT[locale];
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetWamInput, setTargetWamInput] = useState<string>("80");
  const {
    actualWam,
    actualGradedCredits,
    projectedGradedCredits,
    credits,
  } = summary;
  const displayedProjectedWam = forecast.projectedWam ?? summary.projectedWam;
  const actualGrade = getUnimelbGrade(actualWam);
  const projectedGrade = getUnimelbGrade(displayedProjectedWam);
  const progressPct = Math.min(100, (credits.total / TARGET_TOTAL_CREDITS) * 100);

  const parsedTargetWam = Number(targetWamInput);
  const targetWamResult = useMemo(() => {
    if (
      Number.isNaN(parsedTargetWam) ||
      parsedTargetWam <= 0 ||
      parsedTargetWam > 100
    ) {
      return null;
    }
    return calculateTargetWamRequired(
      summary,
      parsedTargetWam,
      TARGET_TOTAL_CREDITS
    );
  }, [summary, parsedTargetWam]);

  return (
    <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto max-w-[1440px] px-4 py-3.5 sm:px-6">
        {/* Top Navbar Row: Brand on Left, Grouped Actions on Right */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#094183] to-[#165cb0] text-white shadow-sm shadow-[#094183]/25">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                {t.appTitle}
              </h1>
              <p className="text-xs text-slate-500">{t.appSubtitle}</p>
            </div>
          </div>

          {/* Grouped Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Primary Plan Controls: Load Demo + Clear */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onLoadDemoPlan}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#094183] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#073266] active:scale-[0.99]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t.loadDemo}
              </button>

              <button
                type="button"
                disabled={!hasPlannedCourses}
                onClick={onClearPlan}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50/70 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200/90 disabled:hover:bg-white disabled:hover:text-slate-600"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t.clear}
              </button>
            </div>

            <div className="hidden h-5 w-px bg-slate-200 sm:block" />

            {/* File Backup / Restore */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onExportJson}
                title={t.backup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              >
                <Download className="h-3.5 w-3.5" />
                {t.backup}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={t.restore}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              >
                <Upload className="h-3.5 w-3.5" />
                {t.restore}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportJson(file);
                  }
                  e.target.value = "";
                }}
              />
            </div>

            <div className="hidden h-5 w-px bg-slate-200 sm:block" />

            {/* Language Switcher */}
            <button
              type="button"
              onClick={onToggleLocale}
              title="Switch Language / 切换中英文"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-slate-50/90 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#094183]/30 hover:bg-[#094183]/5 hover:text-[#094183]"
            >
              <Languages className="h-3.5 w-3.5 text-[#094183]" />
              {locale === "en" ? "中文" : "EN"}
            </button>
          </div>
        </div>

        {/* 4-Column Bento KPI Grid (Actual WAM, Projected WAM, Credits, Target WAM Goal) */}
        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Actual WAM */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                {t.actualWam}
              </span>
              {actualGrade && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getGradeBadgeStyle(
                    actualGrade
                  )}`}
                >
                  {actualGrade}
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight tabular-nums text-slate-900">
                {formatWam(actualWam)}
              </span>
              <span className="text-[11px] text-slate-400">
                {actualGradedCredits} {t.ptsGraded}
              </span>
            </div>
          </div>

          {/* Projected WAM (Smart Forecast Model + Clickable Breakdown) */}
          <div
            role={forecast.actualWam !== null ? "button" : undefined}
            tabIndex={forecast.actualWam !== null ? 0 : undefined}
            onClick={() => {
              if (forecast.actualWam !== null) onOpenForecastModal();
            }}
            onKeyDown={(e) => {
              if (
                forecast.actualWam !== null &&
                (e.key === "Enter" || e.key === " ")
              ) {
                e.preventDefault();
                onOpenForecastModal();
              }
            }}
            className={`flex flex-col justify-between rounded-xl border border-[#094183]/20 bg-gradient-to-br from-[#094183]/[0.05] via-white to-sky-50/40 px-4 py-3 shadow-[0_1px_2px_rgba(9,65,131,0.05)] transition-all ${
              forecast.actualWam !== null
                ? "cursor-pointer hover:border-[#094183]/45 hover:shadow-sm"
                : ""
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#094183]">
                <TrendingUp className="h-3.5 w-3.5" />
                {t.projectedWam}
              </span>
              <div className="flex items-center gap-1">
                {forecast.hasModelPredictions &&
                  forecast.deltaFromActual !== null &&
                  Math.abs(forecast.deltaFromActual) >= 0.05 && (
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        forecast.deltaFromActual > 0
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                          : "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80"
                      }`}
                    >
                      {forecast.deltaFromActual > 0 ? (
                        <TrendingUp className="h-2.5 w-2.5" />
                      ) : (
                        <TrendingDown className="h-2.5 w-2.5" />
                      )}
                      {forecast.deltaFromActual > 0 ? "+" : ""}
                      {forecast.deltaFromActual.toFixed(1)}
                    </span>
                  )}
                {projectedGrade && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getGradeBadgeStyle(
                      projectedGrade
                    )}`}
                  >
                    {projectedGrade}
                  </span>
                )}
              </div>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight tabular-nums text-[#094183]">
                  {formatWam(displayedProjectedWam)}
                </span>
                {forecast.hasModelPredictions &&
                forecast.rangeLow !== null &&
                forecast.rangeHigh !== null ? (
                  <span className="text-[11px] tabular-nums text-slate-500">
                    {t.forecastRangePrefix} {forecast.rangeLow.toFixed(1)}–
                    {forecast.rangeHigh.toFixed(1)}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500">
                    {projectedGradedCredits} {t.ptsTotal}
                  </span>
                )}
              </div>
              {forecast.actualWam !== null && (
                <span className="shrink-0 text-[10px] font-semibold text-[#094183]/80 underline decoration-[#094183]/30 underline-offset-2">
                  {t.forecastDetailsBtn}
                </span>
              )}
            </div>
          </div>

          {/* Credit Progress */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                {t.totalCredits}
              </span>
              <span
                className={`text-xs font-bold tabular-nums ${
                  credits.total > TARGET_TOTAL_CREDITS
                    ? "text-rose-600"
                    : credits.total === TARGET_TOTAL_CREDITS
                      ? "text-emerald-700"
                      : "text-slate-800"
                }`}
              >
                {credits.total}{" "}
                <span className="font-normal text-slate-400">
                  / {TARGET_TOTAL_CREDITS}
                </span>
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  credits.total > TARGET_TOTAL_CREDITS
                    ? "bg-rose-500"
                    : credits.total === TARGET_TOTAL_CREDITS
                      ? "bg-gradient-to-r from-emerald-500 to-emerald-600"
                      : "bg-gradient-to-r from-[#094183] to-[#2563eb]"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-medium text-slate-600">
              <span className="rounded-md bg-blue-100/85 px-1.5 py-0.5 font-semibold text-[#094183]">
                Sci {credits.science}
              </span>
              <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-stone-600">
                Brd {credits.breadth}
              </span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5">
                L1 {credits.level1}
              </span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5">
                L2 {credits.level2}
              </span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5">
                L3 {credits.level3}
              </span>
            </div>
          </div>

          {/* Target WAM Reverse Calculator Card */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Target className="h-3.5 w-3.5 text-[#094183]" />
                {t.targetWamGoal.replace(/[:：]$/, "")}
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100/90 p-0.5">
                {["75", "80", "85"].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTargetWamInput(val)}
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition-all ${
                      targetWamInput === val
                        ? "bg-white text-[#094183] shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {val}
                  </button>
                ))}
                <input
                  type="number"
                  min={50}
                  max={100}
                  step={0.5}
                  aria-label="Target graduation WAM"
                  value={targetWamInput}
                  onChange={(e) => setTargetWamInput(e.target.value)}
                  className="w-11 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-center text-[11px] font-bold tabular-nums text-[#094183] focus:border-[#094183] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-2 text-xs">
              {targetWamResult ? (
                targetWamResult.status === "achieved" ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    {t.goalReached}
                  </span>
                ) : targetWamResult.status === "impossible" ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {t.unreachable} ({targetWamResult.requiredAverage?.toFixed(1)})
                  </span>
                ) : (
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-slate-500">
                      {t.needAvg}{" "}
                      <strong className="text-base font-bold tabular-nums text-[#094183]">
                        {targetWamResult.requiredAverage?.toFixed(1)}
                      </strong>{" "}
                      <span className="text-[11px]">{t.avgUnit}</span>
                    </span>
                    <span className="truncate text-[11px] tabular-nums text-slate-400">
                      {targetWamResult.remainingCredits} {t.ptsUnit}
                    </span>
                  </div>
                )
              ) : (
                <span className="text-[11px] text-slate-400">—</span>
              )}
            </div>
          </div>
        </div>

        {/* Import/Export status notice */}
        {statusNotice && (
          <div
            className={`mt-3 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium ${
              statusNotice.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <span className="flex items-center gap-1.5">
              {statusNotice.type === "success" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              {statusNotice.text}
            </span>
            <button
              type="button"
              onClick={onDismissNotice}
              aria-label="Dismiss message"
              className="rounded p-0.5 opacity-70 transition-opacity hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Validation Status Strip */}
        {hasPlannedCourses && (
          <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {validation.errorCount === 0 && validation.warningCount === 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t.allRulesSatisfied}
                </span>
              ) : (
                <>
                  {validation.errorCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {validation.errorCount}{" "}
                      {validation.errorCount === 1
                        ? t.errorSingular
                        : t.errorPlural}
                    </span>
                  )}
                  {validation.warningCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {validation.warningCount}{" "}
                      {validation.warningCount === 1
                        ? t.warningSingular
                        : t.warningPlural}
                    </span>
                  )}
                </>
              )}

              {/* Degree-level issues inline chips */}
              {validation.degreeIssues.map((issue) => (
                <span
                  key={issue.id}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                    issue.severity === "error"
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  {issue.severity === "error" ? (
                    <AlertCircle className="h-3 w-3 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                  )}
                  {issue.message}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
