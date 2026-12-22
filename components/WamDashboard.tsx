"use client";

import { useMemo, useRef, useState } from "react";
import {
  GraduationCap,
  TrendingUp,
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
import type { ValidationResult } from "@/lib/validator";
import { UI_TEXT, type Locale } from "@/lib/i18n";

interface WamDashboardProps {
  locale: Locale;
  onToggleLocale: () => void;
  summary: WamSummary;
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
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "H2A":
      return "bg-sky-100 text-sky-800 border-sky-200";
    case "H2B":
      return "bg-blue-100 text-blue-800 border-blue-200";
    case "H3":
      return "bg-amber-100 text-amber-800 border-amber-200";
    case "P":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "N":
      return "bg-rose-100 text-rose-800 border-rose-200";
    default:
      return "bg-slate-100 text-slate-500 border-slate-200";
  }
}

export function WamDashboard({
  locale,
  onToggleLocale,
  summary,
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
  const { actualWam, projectedWam, actualGradedCredits, projectedGradedCredits, credits } =
    summary;
  const actualGrade = getUnimelbGrade(actualWam);
  const projectedGrade = getUnimelbGrade(projectedWam);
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
    return calculateTargetWamRequired(summary, parsedTargetWam, TARGET_TOTAL_CREDITS);
  }, [summary, parsedTargetWam]);

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Brand Title + Quick Actions */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#094183] text-white shadow-sm">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  {t.appTitle}
                </h1>
                <p className="text-xs text-slate-500">{t.appSubtitle}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onLoadDemoPlan}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#094183] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#073266]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t.loadDemo}
              </button>

              <button
                type="button"
                onClick={onExportJson}
                title={t.backup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                <Download className="h-3.5 w-3.5" />
                {t.backup}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={t.restore}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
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

              <button
                type="button"
                disabled={!hasPlannedCourses}
                onClick={onClearPlan}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t.clear}
              </button>

              <button
                type="button"
                onClick={onToggleLocale}
                title="Switch Language / 切换中英文"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#094183]/25 bg-[#094183]/5 px-2.5 py-1.5 text-xs font-semibold text-[#094183] transition-colors hover:bg-[#094183]/15"
              >
                <Languages className="h-3.5 w-3.5" />
                {locale === "en" ? "中文" : "EN"}
              </button>
            </div>
          </div>

          {/* Key Metric Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:min-w-[680px]">
            {/* Actual WAM */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  {t.actualWam}
                </span>
                {actualGrade && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getGradeBadgeStyle(
                      actualGrade
                    )}`}
                  >
                    {actualGrade}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-slate-900">
                  {formatWam(actualWam)}
                </span>
                <span className="text-xs text-slate-400">
                  {actualGradedCredits} {t.ptsGraded}
                </span>
              </div>
            </div>

            {/* Projected WAM */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-xs font-medium text-slate-500">
                  <TrendingUp className="h-3.5 w-3.5 text-[#094183]" />
                  {t.projectedWam}
                </span>
                {projectedGrade && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getGradeBadgeStyle(
                      projectedGrade
                    )}`}
                  >
                    {projectedGrade}
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums text-[#094183]">
                  {formatWam(projectedWam)}
                </span>
                <span className="text-xs text-slate-400">
                  {projectedGradedCredits} {t.ptsTotal}
                </span>
              </div>
            </div>

            {/* Credit Progress */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-xs font-medium text-slate-500">
                  <BookOpen className="h-3.5 w-3.5 text-slate-500" />
                  {t.totalCredits}
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-700">
                  {credits.total} / {TARGET_TOTAL_CREDITS}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#094183] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-slate-600">
                <span className="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-700">
                  Sci {credits.science}
                </span>
                <span className="rounded bg-teal-50 px-1.5 py-0.5 font-medium text-teal-700">
                  Brd {credits.breadth}
                </span>
                <span className="rounded bg-slate-200/70 px-1.5 py-0.5">
                  L1 {credits.level1}
                </span>
                <span className="rounded bg-slate-200/70 px-1.5 py-0.5">
                  L2 {credits.level2}
                </span>
                <span className="rounded bg-slate-200/70 px-1.5 py-0.5">
                  L3 {credits.level3}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Target WAM Reverse Calculator Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <Target className="h-3.5 w-3.5 text-[#094183]" />
              {t.targetWamGoal}
            </span>
            <input
              type="number"
              min={50}
              max={100}
              step={0.5}
              aria-label="Target graduation WAM"
              value={targetWamInput}
              onChange={(e) => setTargetWamInput(e.target.value)}
              className="w-16 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-bold tabular-nums text-[#094183] focus:border-[#094183] focus:outline-none"
            />
            <div className="flex gap-1">
              {[
                { label: "H2A (75)", val: "75" },
                { label: "H1 (80)", val: "80" },
                { label: "Dean's (85)", val: "85" },
              ].map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  onClick={() => setTargetWamInput(preset.val)}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    targetWamInput === preset.val
                      ? "bg-[#094183] text-white"
                      : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {targetWamResult && (
            <div className="text-xs">
              {targetWamResult.status === "achieved" ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t.goalReached} ({t.actualWam} {formatWam(actualWam)})
                </span>
              ) : targetWamResult.status === "impossible" ? (
                <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {t.unreachable} ({targetWamResult.requiredAverage?.toFixed(1)}{" "}
                  {t.avgUnit} {t.acrossRemaining}{" "}
                  {targetWamResult.remainingCredits} {t.ptsUnit})
                </span>
              ) : (
                <span className="text-slate-600">
                  {t.needAvg}{" "}
                  <strong className="font-bold tabular-nums text-[#094183]">
                    {targetWamResult.requiredAverage?.toFixed(1)} {t.avgUnit}
                  </strong>{" "}
                  {t.acrossRemaining}{" "}
                  <strong className="tabular-nums">
                    {targetWamResult.remainingCredits} {t.ptsUnit}
                  </strong>{" "}
                  {locale === "en"
                    ? `(${Math.round(targetWamResult.remainingCredits / 12.5)} ${t.standardSubjects})`
                    : `· 约 ${Math.round(targetWamResult.remainingCredits / 12.5)} ${t.standardSubjects}`}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Import/Export status notice */}
        {statusNotice && (
          <div
            className={`mt-3 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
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
          <div className="mt-3.5 flex flex-col gap-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              {validation.errorCount === 0 && validation.warningCount === 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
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
