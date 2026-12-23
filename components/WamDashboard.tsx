"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  GraduationCap,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  RotateCcw,
  Download,
  Upload,
  Target,
  Languages,
  Search,
  MoreHorizontal,
  Gauge,
  ChevronRight,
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
  allowOverload: boolean;
  onToggleAllowOverload: () => void;
  onOpenCatalog: () => void;
  onLoadDemoPlan: () => void;
  onClearPlan: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
}

const TARGET_TOTAL_CREDITS = 300;

function formatWam(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

function getGradeBadgeStyle(grade: string | null): string {
  switch (grade) {
    case "H1":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80";
    case "H2A":
      return "bg-blue-50 text-[#094183] ring-1 ring-blue-200/80";
    case "H2B":
      return "bg-slate-100 text-slate-700 ring-1 ring-slate-200/80";
    case "H3":
      return "bg-amber-50 text-amber-800 ring-1 ring-amber-200/80";
    case "P":
      return "bg-stone-100 text-stone-700 ring-1 ring-stone-200/80";
    case "N":
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80";
    default:
      return "bg-stone-100 text-stone-500 ring-1 ring-stone-200/80";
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
  allowOverload,
  onToggleAllowOverload,
  onOpenCatalog,
  onLoadDemoPlan,
  onClearPlan,
  onExportJson,
  onImportJson,
}: WamDashboardProps) {
  const t = UI_TEXT[locale];
  const isZh = locale === "zh";
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [targetWamInput, setTargetWamInput] = useState<string>("80");

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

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

  const hasIssues = validation.errorCount > 0 || validation.warningCount > 0;

  return (
    <header className="border-b border-black/[0.06] bg-white/85 backdrop-blur-md">
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
        {/* Layer 1: Single-Row Minimalist Top Bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#094183] text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <div className="flex min-w-0 items-baseline gap-2.5">
              <h1 className="truncate text-[15px] font-semibold tracking-tight text-slate-900 sm:text-base">
                {t.appTitle}
              </h1>
              <span className="hidden text-xs text-slate-400 xl:inline">
                Computing &amp; Software Systems
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {allowOverload && (
              <button
                type="button"
                onClick={onToggleAllowOverload}
                title={isZh ? "点击关闭 Overload 超修模式" : "Click to disable Overload mode"}
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200/80 transition-colors hover:bg-amber-100/70"
              >
                <Gauge className="h-3 w-3" />
                <span>{isZh ? "Overload 已开" : "Overload On"}</span>
              </button>
            )}

            {!hasPlannedCourses && (
              <button
                type="button"
                onClick={onLoadDemoPlan}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-stone-50 hover:text-slate-900"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#094183]" />
                {t.loadDemo}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCatalog}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#094183] px-3 py-1.5 text-xs font-medium text-white shadow-[0_1px_2px_rgba(9,65,131,0.2)] transition-all hover:bg-[#073266] active:scale-[0.99]"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{t.subjectSearch}</span>
              <kbd className="ml-1 hidden rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-white/85 sm:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={onToggleLocale}
              title="Switch Language / 切换中英文"
              className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-stone-50 hover:text-slate-900"
            >
              <Languages className="h-3.5 w-3.5 text-slate-400" />
              {locale === "en" ? "中文" : "EN"}
            </button>

            {/* Minimalist More Menu (Overload, Backup, Restore, Demo, Clear) */}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsMenuOpen((v) => !v)}
                aria-label={isZh ? "更多操作" : "More actions"}
                aria-expanded={isMenuOpen}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                  isMenuOpen
                    ? "border-black/15 bg-stone-100 text-slate-900"
                    : "border-black/[0.08] bg-white text-slate-500 hover:bg-stone-50 hover:text-slate-900"
                }`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {isMenuOpen && (
                <div className="absolute right-0 top-10 z-30 w-56 rounded-xl border border-black/[0.08] bg-white/95 p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.12)] backdrop-blur-md">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={allowOverload}
                    onClick={() => {
                      onToggleAllowOverload();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-stone-100/80"
                  >
                    <span className="flex items-center gap-2">
                      <Gauge className="h-3.5 w-3.5 text-slate-400" />
                      {t.allowOverload}
                    </span>
                    <span
                      className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                        allowOverload ? "bg-[#094183]" : "bg-stone-300"
                      }`}
                    >
                      <span
                        className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                          allowOverload ? "translate-x-3.5" : "translate-x-0.5"
                        }`}
                      />
                    </span>
                  </button>

                  <div className="my-1 h-px bg-black/[0.06]" />

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onExportJson();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-stone-100/80"
                  >
                    <Download className="h-3.5 w-3.5 text-slate-400" />
                    {t.backup}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-stone-100/80"
                  >
                    <Upload className="h-3.5 w-3.5 text-slate-400" />
                    {t.restore}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onLoadDemoPlan();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-stone-100/80"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-slate-400" />
                    {t.loadDemo}
                  </button>

                  <div className="my-1 h-px bg-black/[0.06]" />

                  <button
                    type="button"
                    disabled={!hasPlannedCourses}
                    onClick={() => {
                      setIsMenuOpen(false);
                      onClearPlan();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t.clear}
                  </button>
                </div>
              )}
            </div>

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
        </div>

        {/* Layer 2: 4-Column Apple/Anthropic Minimalist KPI Bento */}
        <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Actual WAM */}
          <div className="flex flex-col justify-between rounded-2xl border border-black/[0.06] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.025)]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500">
                {t.actualWam}
              </span>
              {actualGrade && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${getGradeBadgeStyle(
                    actualGrade
                  )}`}
                >
                  {actualGrade}
                </span>
              )}
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-[28px] font-semibold leading-none tracking-tight tabular-nums text-slate-900">
                {formatWam(actualWam)}
              </span>
              <span className="text-[11px] tabular-nums text-slate-400">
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
            className={`group flex flex-col justify-between rounded-2xl border border-[#094183]/18 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(9,65,131,0.04)] transition-all ${
              forecast.actualWam !== null
                ? "cursor-pointer hover:border-[#094183]/40 hover:shadow-[0_4px_12px_rgba(9,65,131,0.08)]"
                : ""
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium text-[#094183]">
                {t.projectedWam}
              </span>
              <div className="flex items-center gap-1.5">
                {forecast.hasModelPredictions &&
                  forecast.deltaFromActual !== null &&
                  Math.abs(forecast.deltaFromActual) >= 0.05 && (
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                        forecast.deltaFromActual > 0
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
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
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${getGradeBadgeStyle(
                      projectedGrade
                    )}`}
                  >
                    {projectedGrade}
                  </span>
                )}
              </div>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="text-[28px] font-semibold leading-none tracking-tight tabular-nums text-[#094183]">
                  {formatWam(displayedProjectedWam)}
                </span>
                {forecast.hasModelPredictions &&
                forecast.rangeLow !== null &&
                forecast.rangeHigh !== null ? (
                  <span className="text-[11px] tabular-nums text-slate-400">
                    {forecast.rangeLow.toFixed(1)}–{forecast.rangeHigh.toFixed(1)}
                  </span>
                ) : (
                  <span className="text-[11px] tabular-nums text-slate-400">
                    {projectedGradedCredits} {t.ptsTotal}
                  </span>
                )}
              </div>
              {forecast.actualWam !== null && (
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-slate-400 transition-colors group-hover:text-[#094183]">
                  {isZh ? "详情" : "Details"}
                  <ChevronRight className="h-3 w-3" />
                </span>
              )}
            </div>
          </div>

          {/* Credit Progress */}
          <div className="flex flex-col justify-between rounded-2xl border border-black/[0.06] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.025)]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500">
                {t.totalCredits}
              </span>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  credits.total > TARGET_TOTAL_CREDITS
                    ? "text-rose-600"
                    : credits.total === TARGET_TOTAL_CREDITS
                      ? "text-emerald-700"
                      : "text-slate-900"
                }`}
              >
                {credits.total}
                <span className="font-normal text-slate-400">
                  {" "}
                  / {TARGET_TOTAL_CREDITS}
                </span>
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  credits.total > TARGET_TOTAL_CREDITS
                    ? "bg-rose-500"
                    : credits.total === TARGET_TOTAL_CREDITS
                      ? "bg-emerald-600"
                      : "bg-[#094183]"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] tabular-nums text-slate-500">
              <span>
                <span className="font-semibold text-[#094183]">Sci</span>{" "}
                {credits.science}
              </span>
              <span>
                <span className="font-semibold text-stone-600">Brd</span>{" "}
                {credits.breadth}
              </span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-400">
                L1 {credits.level1} / L2 {credits.level2} / L3 {credits.level3}
              </span>
            </div>
          </div>

          {/* Target WAM Reverse Calculator Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-black/[0.06] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.025)]">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <Target className="h-3 w-3 text-slate-400" />
                {t.targetWamGoal.replace(/[:：]$/, "")}
              </span>
              <div className="flex items-center gap-0.5 rounded-lg bg-stone-100/90 p-0.5">
                {["75", "80", "85"].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTargetWamInput(val)}
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition-all ${
                      targetWamInput === val
                        ? "bg-white text-[#094183] shadow-2xs"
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
                  className="w-10 rounded-md border border-black/[0.08] bg-white px-1 py-0.5 text-center text-[11px] font-semibold tabular-nums text-[#094183] focus:border-[#094183] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-2">
              {targetWamResult ? (
                targetWamResult.status === "achieved" ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {t.goalReached}
                  </span>
                ) : targetWamResult.status === "impossible" ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {t.unreachable} ({targetWamResult.requiredAverage?.toFixed(1)})
                  </span>
                ) : (
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[11px] text-slate-500">
                        {t.needAvg}
                      </span>
                      <span className="text-xl font-semibold leading-none tracking-tight tabular-nums text-slate-900">
                        {targetWamResult.requiredAverage?.toFixed(1)}
                      </span>
                    </div>
                    <span className="truncate text-[11px] tabular-nums text-slate-400">
                      {targetWamResult.remainingCredits} {t.ptsUnit}
                    </span>
                  </div>
                )
              ) : (
                <span className="text-xs text-slate-400">—</span>
              )}
            </div>
          </div>
        </div>

        {/* Calm UI Validation Strip — ONLY shown when there are actual errors or warnings */}
        {hasPlannedCourses && hasIssues && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-black/[0.05] pt-2.5">
            {validation.errorCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200/80">
                <AlertCircle className="h-3 w-3" />
                {validation.errorCount}{" "}
                {validation.errorCount === 1
                  ? t.errorSingular
                  : t.errorPlural}
              </span>
            )}
            {validation.warningCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/80">
                <AlertTriangle className="h-3 w-3" />
                {validation.warningCount}{" "}
                {validation.warningCount === 1
                  ? t.warningSingular
                  : t.warningPlural}
              </span>
            )}
            {validation.degreeIssues.map((issue) => (
              <span
                key={issue.id}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                  issue.severity === "error"
                    ? "bg-rose-50/80 text-rose-700 ring-1 ring-rose-200/60"
                    : "bg-amber-50/80 text-amber-800 ring-1 ring-amber-200/60"
                }`}
              >
                {issue.message}
              </span>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
