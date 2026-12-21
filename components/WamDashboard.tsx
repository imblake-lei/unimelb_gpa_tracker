"use client";

import {
  GraduationCap,
  TrendingUp,
  BookOpen,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import type { WamSummary } from "@/lib/wam";
import { getUnimelbGrade } from "@/lib/wam";
import type { ValidationResult } from "@/lib/validator";

interface WamDashboardProps {
  summary: WamSummary;
  validation: ValidationResult;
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

export function WamDashboard({ summary, validation }: WamDashboardProps) {
  const { actualWam, projectedWam, actualGradedCredits, projectedGradedCredits, credits } =
    summary;
  const actualGrade = getUnimelbGrade(actualWam);
  const projectedGrade = getUnimelbGrade(projectedWam);
  const progressPct = Math.min(100, (credits.total / TARGET_TOTAL_CREDITS) * 100);
  const hasPlannedCourses = credits.total > 0;

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Brand Title */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#094183] text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                UniMelb BSc (CS) Course &amp; WAM Planner
              </h1>
              <p className="text-xs text-slate-500">
                Computing and Software Systems · Interactive Degree Sandbox
              </p>
            </div>
          </div>

          {/* Key Metric Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:min-w-[680px]">
            {/* Actual WAM */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Actual WAM</span>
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
                  {actualGradedCredits} pts graded
                </span>
              </div>
            </div>

            {/* Projected WAM */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-xs font-medium text-slate-500">
                  <TrendingUp className="h-3.5 w-3.5 text-[#094183]" />
                  Projected WAM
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
                  {projectedGradedCredits} pts total
                </span>
              </div>
            </div>

            {/* Credit Progress */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-xs font-medium text-slate-500">
                  <BookOpen className="h-3.5 w-3.5 text-slate-500" />
                  Total Credits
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

        {/* Validation Status Strip */}
        {hasPlannedCourses && (
          <div className="mt-3.5 flex flex-col gap-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-2">
              {validation.errorCount === 0 && validation.warningCount === 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  All degree, prerequisite &amp; load rules satisfied
                </span>
              ) : (
                <>
                  {validation.errorCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {validation.errorCount}{" "}
                      {validation.errorCount === 1 ? "Error" : "Errors"}
                    </span>
                  )}
                  {validation.warningCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {validation.warningCount}{" "}
                      {validation.warningCount === 1 ? "Warning" : "Warnings"}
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
