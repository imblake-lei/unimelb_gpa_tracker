"use client";

import { useState } from "react";
import {
  Trash2,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  AlertTriangle,
  X,
  ArrowRightLeft,
  ShieldCheck,
  Calculator,
  ShieldAlert,
  Plus,
  Minus,
  ChevronDown,
  ChevronUp,
  StickyNote,
} from "lucide-react";
import type {
  Course,
  GradeStatus,
  PlannedCourse,
  SemesterPressure,
  SemesterSlot,
} from "@/lib/types";
import { getPlannedItemKey } from "@/lib/types";
import { calculateAssessmentSummary } from "@/lib/assessments";
import { getUnimelbGrade } from "@/lib/wam";
import { OPTIONAL_SEMESTERS } from "@/lib/semesters";
import {
  VALIDATION_RULES,
  getSemesterCreditLimits,
  type ValidationResult,
} from "@/lib/validator";
import { UI_TEXT, type Locale } from "@/lib/i18n";
import { CourseNoteModal } from "./CourseNoteModal";

interface SemesterBoardProps {
  locale: Locale;
  visibleSemesters: SemesterSlot[];
  enabledOptionalSemesters: string[];
  onToggleOptionalSemester: (semesterId: string) => void;
  plannedCourses: PlannedCourse[];
  courseMap: Map<string, Course>;
  selectedSemesterId: string;
  onSelectSemester: (semesterId: string) => void;
  onOpenCatalogForSemester: (semesterId: string) => void;
  allowOverload: boolean;
  waivedCourses: string[];
  waivedPrereqFor: string[];
  totalCredits: number;
  semesterSlotLimits: Record<string, number>;
  onUpdateSemesterSlotLimit: (
    semesterId: string,
    slotLimit: number | undefined
  ) => void;
  onWaiveCourse: (courseCode: string) => void;
  onRemoveWaivedCourse: (courseCode: string) => void;
  onWaivePrereqFor: (courseCode: string) => void;
  onRemoveWaivedPrereqFor: (courseCode: string) => void;
  validation: ValidationResult;
  onRemoveCourse: (itemKey: string) => void;
  onMoveCourse: (itemKey: string, targetSemesterId: string) => void;
  onSwapCourses: (sourceItemKey: string, targetItemKey: string) => void;
  onAddCourse: (courseCode: string, semesterId: string) => void;
  onUpdateScore: (itemKey: string, score: number | null) => void;
  onUpdateGradeStatus: (itemKey: string, status: GradeStatus) => void;
  onOpenReplacePlaceholder: (itemKey: string) => void;
  onOpenAssessments: (itemKey: string) => void;
  /** Per-semester workload marker keyed by semester id. */
  semesterPressure: Record<string, SemesterPressure>;
  onCycleSemesterPressure: (semesterId: string) => void;
  /** Persists (or clears) a personal note on a single planned course. */
  onUpdateCourseNote: (itemKey: string, note: string | undefined) => void;
}

function getSemesterShortTitle(semester: SemesterSlot): string {
  switch (semester.term) {
    case "S1":
      return "Semester 1";
    case "S2":
      return "Semester 2";
    case "Summer":
      return "Summer Term";
    case "Winter":
      return "Winter Term";
  }
}

export function SemesterBoard({
  locale,
  visibleSemesters,
  enabledOptionalSemesters,
  onToggleOptionalSemester,
  plannedCourses,
  courseMap,
  selectedSemesterId,
  onSelectSemester,
  onOpenCatalogForSemester,
  allowOverload,
  waivedCourses,
  waivedPrereqFor,
  totalCredits,
  semesterSlotLimits,
  onUpdateSemesterSlotLimit,
  onWaiveCourse,
  onRemoveWaivedCourse,
  onWaivePrereqFor,
  onRemoveWaivedPrereqFor,
  validation,
  onRemoveCourse,
  onMoveCourse,
  onSwapCourses,
  onAddCourse,
  onUpdateScore,
  onUpdateGradeStatus,
  onOpenReplacePlaceholder,
  onOpenAssessments,
  semesterPressure,
  onCycleSemesterPressure,
  onUpdateCourseNote,
}: SemesterBoardProps) {
  const t = UI_TEXT[locale];
  const isZh = locale === "zh";
  const [dragOverSemesterId, setDragOverSemesterId] = useState<string | null>(
    null
  );
  const [draggedItemKey, setDraggedItemKey] = useState<string | null>(null);
  const [dragOverItemKey, setDragOverItemKey] = useState<string | null>(null);
  const [collapsedYears, setCollapsedYears] = useState<Set<number>>(
    () => new Set()
  );
  const [mobileYearFilter, setMobileYearFilter] = useState<
    "all" | 1 | 2 | 3
  >("all");
  const [noteEditor, setNoteEditor] = useState<{
    itemKey: string;
    courseCode: string;
    courseName: string;
    note?: string;
  } | null>(null);

  const pressureStyles: Record<
    SemesterPressure,
    { dot: string; pill: string; label: string }
  > = {
    light: {
      dot: "bg-emerald-500",
      pill: "bg-emerald-50/80 text-emerald-700 ring-emerald-200/70 dark:bg-emerald-500/12 dark:text-emerald-300 dark:ring-emerald-400/25",
      label: t.pressureLight,
    },
    moderate: {
      dot: "bg-amber-500",
      pill: "bg-amber-50/80 text-amber-800 ring-amber-200/70 dark:bg-amber-500/12 dark:text-amber-300 dark:ring-amber-400/25",
      label: t.pressureModerate,
    },
    heavy: {
      dot: "bg-rose-500",
      pill: "bg-rose-50/80 text-rose-700 ring-rose-200/70 dark:bg-rose-500/12 dark:text-rose-300 dark:ring-rose-400/25",
      label: t.pressureHeavy,
    },
  };

  const enabledSet = new Set(enabledOptionalSemesters);
  const isAtCreditCap = totalCredits >= VALIDATION_RULES.TOTAL_MAX_CREDITS;

  const toggleYearCollapse = (year: number) => {
    setCollapsedYears((prev) => {
      const next = new Set(prev);
      if (next.has(year)) next.delete(year);
      else next.add(year);
      return next;
    });
  };

  const years = [1, 2, 3] as const;

  return (
    <section className="flex flex-1 flex-col gap-6 pb-8">
      {/* Compact Inline Waived Prerequisites / Prior Study Pill (only shown when active) */}
      {(waivedCourses.length > 0 || waivedPrereqFor.length > 0) && (
        <div className="inline-flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-full border border-black/[0.07] bg-white/85 px-3 py-1 text-[11px] shadow-[0_1px_2px_rgba(28,25,23,0.03)] dark:border-white/[0.08] dark:bg-[#1E1D1A]">
          <span className="inline-flex items-center gap-1 font-medium text-stone-500 dark:text-stone-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            {t.exemptionsWaivers}
          </span>
          {waivedCourses.map((code) => (
            <span
              key={`waived-course-${code}`}
              className="inline-flex items-center gap-1 rounded-full bg-stone-100/90 px-2 py-0.5 text-[11px] font-medium text-stone-700 dark:bg-white/[0.08] dark:text-stone-200"
            >
              <span className="text-stone-400 dark:text-stone-500">
                {t.priorStudy}
              </span>{" "}
              <strong className="font-mono font-semibold">{code}</strong>
              <button
                type="button"
                onClick={() => onRemoveWaivedCourse(code)}
                title={`Restore ${code} prerequisite check`}
                className="ml-0.5 rounded-full p-0.5 text-stone-400 transition-colors hover:bg-stone-200 hover:text-stone-900 dark:hover:bg-white/[0.12] dark:hover:text-stone-100"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
          {waivedPrereqFor.map((code) => (
            <span
              key={`waived-for-${code}`}
              className="inline-flex items-center gap-1 rounded-full bg-stone-100/90 px-2 py-0.5 text-[11px] font-medium text-stone-700 dark:bg-white/[0.08] dark:text-stone-200"
            >
              <span className="text-stone-400 dark:text-stone-500">
                {t.waivedPrereqFor}
              </span>{" "}
              <strong className="font-mono font-semibold">{code}</strong>
              <button
                type="button"
                onClick={() => onRemoveWaivedPrereqFor(code)}
                title={`Restore prerequisite check for ${code}`}
                className="ml-0.5 rounded-full p-0.5 text-stone-400 transition-colors hover:bg-stone-200 hover:text-stone-900 dark:hover:bg-white/[0.12] dark:hover:text-stone-100"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Mobile-Only Sticky Year Filter Bar */}
      <div className="sticky top-0 z-20 -mx-4 border-b border-black/[0.06] bg-[#F7F6F3]/95 px-4 py-2 backdrop-blur-md dark:border-white/[0.07] dark:bg-[#141311]/95 sm:hidden">
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-black/[0.045] p-1 dark:bg-white/[0.06]">
          {(
            [
              { id: "all", label: isZh ? "全部" : "All" },
              { id: 1, label: isZh ? "大一 Y1" : "Year 1" },
              { id: 2, label: isZh ? "大二 Y2" : "Year 2" },
              { id: 3, label: isZh ? "大三 Y3" : "Year 3" },
            ] as const
          ).map((tab) => {
            const active = mobileYearFilter === tab.id;
            return (
              <button
                key={String(tab.id)}
                type="button"
                onClick={() => setMobileYearFilter(tab.id)}
                className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "bg-white text-[#094183] shadow-2xs dark:bg-[#262521] dark:text-[#7CB4FF]"
                    : "text-stone-500 active:text-stone-800 dark:text-stone-400 dark:active:text-stone-200"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Un-boxed Editorial Year Sections Directly on Warm Paper Canvas */}
      <div className="flex flex-col gap-7 sm:gap-9">
        {years.map((year) => {
          const isHiddenOnMobile =
            mobileYearFilter !== "all" && mobileYearFilter !== year;
          const yearSemesters = visibleSemesters.filter((s) => s.year === year);
          const availableOptionalForYear = OPTIONAL_SEMESTERS.filter(
            (s) => s.year === year && !enabledSet.has(s.id)
          );
          const yearCredits = yearSemesters.reduce((sum, sem) => {
            const semItems = plannedCourses.filter(
              (p) => p.semesterId === sem.id
            );
            return (
              sum +
              semItems.reduce(
                (acc, item) =>
                  acc + (courseMap.get(item.courseCode)?.credits ?? 0),
                0
              )
            );
          }, 0);
          const isCollapsed = collapsedYears.has(year);

          return (
            <div
              key={year}
              className={`${
                isHiddenOnMobile ? "hidden sm:flex" : "flex"
              } flex-col gap-4 sm:gap-5`}
            >
              {/* Editorial Year Header + Crisp 1px Hairline Rule */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.07] pb-2.5 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => toggleYearCollapse(year)}
                  className="group flex items-baseline gap-2.5 text-left"
                >
                  <h2 className="text-[19px] font-semibold tracking-tight text-stone-900 dark:text-[#F5F3EE]">
                    Year {year}
                  </h2>
                  {isZh && (
                    <span className="text-xs font-medium text-stone-400 dark:text-stone-500">
                      第 {year} 年
                    </span>
                  )}
                  <span className="text-xs font-medium tabular-nums text-stone-400 dark:text-stone-500">
                    · {yearCredits} pts
                  </span>
                  <span className="ml-0.5 inline-flex items-center rounded-md p-1 text-stone-400 transition-colors group-hover:bg-black/[0.04] group-hover:text-stone-700 dark:text-stone-500 dark:group-hover:bg-white/[0.07] dark:group-hover:text-stone-200">
                    {isCollapsed ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronUp className="h-4 w-4" />
                    )}
                  </span>
                </button>

                {!isCollapsed && availableOptionalForYear.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    {availableOptionalForYear.map((sem) => (
                      <button
                        key={sem.id}
                        type="button"
                        onClick={() => onToggleOptionalSemester(sem.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-white/80 px-2.5 py-1 text-[11px] font-medium text-stone-500 transition-colors hover:border-[#094183]/35 hover:bg-white hover:text-[#094183] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-stone-400 dark:hover:border-[#60A5FA]/40 dark:hover:bg-white/[0.08] dark:hover:text-[#7CB4FF]"
                      >
                        <Plus className="h-3 w-3" />
                        {sem.term}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Semesters inside this Year */}
              {!isCollapsed && (
                <div className="flex flex-col gap-6">
                  {yearSemesters.map((semester) => {
                    const items = plannedCourses.filter(
                      (p) => p.semesterId === semester.id
                    );
                    const semCredits = items.reduce(
                      (acc, item) =>
                        acc + (courseMap.get(item.courseCode)?.credits ?? 0),
                      0
                    );

                    // Compute Semester WAM (credit-weighted across graded non-Pass/Fail courses)
                    let semActualSum = 0;
                    let semActualCredits = 0;
                    let semAllSum = 0;
                    let semAllCredits = 0;
                    for (const item of items) {
                      const c = courseMap.get(item.courseCode);
                      if (!c || c.isPassFail) continue;
                      if (
                        item.score !== null &&
                        typeof item.score === "number" &&
                        !Number.isNaN(item.score)
                      ) {
                        semAllSum += item.score * c.credits;
                        semAllCredits += c.credits;
                        if (item.gradeStatus === "actual") {
                          semActualSum += item.score * c.credits;
                          semActualCredits += c.credits;
                        }
                      }
                    }
                    const semWam =
                      semActualCredits > 0
                        ? {
                            value: semActualSum / semActualCredits,
                            isEstimate: false,
                          }
                        : semAllCredits > 0
                          ? {
                              value: semAllSum / semAllCredits,
                              isEstimate: true,
                            }
                          : null;

                    const isSelected = semester.id === selectedSemesterId;
                    const limits = getSemesterCreditLimits(
                      semester,
                      allowOverload
                    );
                    const semIssues =
                      validation.semesterIssues[semester.id] ?? [];
                    const hasSemError = semIssues.some(
                      (i) => i.severity === "error"
                    );
                    const hasSemWarning = semIssues.some(
                      (i) => i.severity === "warning"
                    );
                    const isDragOver = dragOverSemesterId === semester.id;
                    const defaultSlotCount =
                      semester.term === "Summer" || semester.term === "Winter"
                        ? 2
                        : 4;
                    const maxSlotCount = allowOverload
                      ? defaultSlotCount + 1
                      : defaultSlotCount;
                    const customCap = semesterSlotLimits[semester.id];
                    const effectiveSlotCount =
                      customCap !== undefined
                        ? Math.min(maxSlotCount, customCap)
                        : maxSlotCount;
                    const emptySlotCount = Math.max(
                      0,
                      effectiveSlotCount - items.length
                    );
                    const totalVisibleSlots = items.length + emptySlotCount;
                    const canAddMoreSlots = totalVisibleSlots < maxSlotCount;
                    const canRemoveEmptySlot = totalVisibleSlots > 1;

                    return (
                      <div
                        key={semester.id}
                        onClick={() => onSelectSemester(semester.id)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                          if (dragOverSemesterId !== semester.id) {
                            setDragOverSemesterId(semester.id);
                          }
                        }}
                        onDragLeave={(e) => {
                          if (
                            !e.currentTarget.contains(
                              e.relatedTarget as Node | null
                            )
                          ) {
                            setDragOverSemesterId(null);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverSemesterId(null);
                          setDraggedItemKey(null);
                          setDragOverItemKey(null);
                          const movedItemKey = e.dataTransfer.getData(
                            "application/x-unimelb-planned"
                          );
                          if (movedItemKey) {
                            onMoveCourse(movedItemKey, semester.id);
                            return;
                          }
                          const catalogCode = e.dataTransfer.getData(
                            "application/x-unimelb-catalog"
                          );
                          if (catalogCode) {
                            onAddCourse(catalogCode, semester.id);
                          }
                        }}
                        className={`rounded-2xl transition-all ${
                          isDragOver
                            ? "-mx-2 bg-[#094183]/[0.04] p-2 ring-2 ring-[#094183]/35 dark:bg-[#60A5FA]/[0.08] dark:ring-[#60A5FA]/40"
                            : hasSemError
                              ? "-mx-2 bg-rose-50/50 p-2 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:ring-rose-500/30"
                              : ""
                        }`}
                      >
                        {/* Clean Typographic Semester Subheader */}
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <h3
                              className={`text-xs font-semibold uppercase tracking-wider ${
                                isSelected
                                  ? "text-[#094183] dark:text-[#7CB4FF]"
                                  : "text-stone-500 dark:text-stone-400"
                              }`}
                            >
                              {getSemesterShortTitle(semester)}
                            </h3>
                            {(() => {
                              const pressure =
                                semesterPressure[semester.id];
                              const style = pressure
                                ? pressureStyles[pressure]
                                : null;
                              return (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onCycleSemesterPressure(semester.id);
                                  }}
                                  title={t.pressureTitle}
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 transition-colors ${
                                    style
                                      ? style.pill
                                      : "bg-transparent text-stone-400 ring-black/[0.07] hover:bg-white/70 hover:text-stone-600 dark:text-stone-500 dark:ring-white/[0.09] dark:hover:bg-white/[0.05] dark:hover:text-stone-300"
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      style ? style.dot : "bg-stone-300 dark:bg-stone-600"
                                    }`}
                                  />
                                  {style ? style.label : t.pressureUnset}
                                </button>
                              );
                            })()}
                            {canAddMoreSlots && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const nextCap = totalVisibleSlots + 1;
                                  onUpdateSemesterSlotLimit(
                                    semester.id,
                                    nextCap >= maxSlotCount ? undefined : nextCap
                                  );
                                }}
                                className="inline-flex items-center gap-0.5 rounded-full border border-black/[0.07] bg-white/80 px-2 py-0.5 text-[10px] font-medium text-stone-500 transition-colors hover:border-[#094183]/35 hover:text-[#094183] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-stone-400 dark:hover:border-[#60A5FA]/40 dark:hover:text-[#7CB4FF]"
                              >
                                <Plus className="h-2.5 w-2.5" />
                                {t.addEmptySlotBtn}
                              </button>
                            )}
                            {semester.isOptional && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleOptionalSemester(semester.id);
                                }}
                                title={`${t.removeTermBtn} (${semester.label})`}
                                className="inline-flex items-center gap-0.5 rounded-full border border-black/[0.07] bg-white/80 px-2 py-0.5 text-[10px] font-medium text-stone-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-stone-500 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                              >
                                <Minus className="h-2.5 w-2.5" />
                                {t.removeTermBtn}
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-3">
                            {semWam && (
                              <span
                                className={`text-[11px] font-medium tabular-nums ${
                                  semWam.isEstimate
                                    ? "text-stone-400 dark:text-stone-500"
                                    : "text-stone-500 dark:text-stone-400"
                                }`}
                              >
                                {semWam.isEstimate
                                  ? isZh
                                    ? "预期均分 "
                                    : "Est. "
                                  : "WAM "}
                                <strong className="font-semibold text-stone-800 dark:text-stone-200">
                                  {semWam.value.toFixed(1)}
                                </strong>
                              </span>
                            )}
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                                hasSemError
                                  ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                                  : hasSemWarning
                                    ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                                    : "text-stone-400 dark:text-stone-500"
                              }`}
                            >
                              {semCredits} / {limits.activeMax} pts
                            </span>
                          </div>
                        </div>

                        {/* Semester-level validation banner (overload) */}
                        {semIssues.length > 0 && (
                          <div className="mb-3 flex flex-col gap-1">
                            {semIssues.map((issue) => (
                              <div
                                key={issue.id}
                                className={`flex items-start gap-1.5 rounded-xl px-3 py-2 text-[11px] font-medium ${
                                  issue.severity === "error"
                                    ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30"
                                    : "bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30"
                                }`}
                              >
                                {issue.severity === "error" ? (
                                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                )}
                                <span>{issue.message}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* 4-Column Tactile White Index Cards */}
                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                          {items.map((planned) => {
                            const course = courseMap.get(planned.courseCode);
                            if (!course) return null;
                            const itemKey = getPlannedItemKey(planned);
                            const isPlaceholder = Boolean(course.isPlaceholder);
                            const assessmentSummary =
                              planned.assessments &&
                              planned.assessments.length > 0
                                ? calculateAssessmentSummary(
                                    planned.assessments
                                  )
                                : null;
                            const isTechnicalFail = Boolean(
                              assessmentSummary?.isTechnicalFail
                            );
                            const gradedAssessmentCount =
                              planned.assessments?.filter(
                                (a) => a.score !== null
                              ).length ?? 0;
                            const grade = isTechnicalFail
                              ? "NH"
                              : getUnimelbGrade(planned.score);

                            const cardIssues =
                              validation.courseIssues[course.code] ?? [];
                            const hasCardError = cardIssues.some(
                              (i) => i.severity === "error"
                            );
                            const hasCardWarning = cardIssues.some(
                              (i) => i.severity === "warning"
                            );

                            // Refined 3px left accent bar + clean typographic eyebrow (Zero pastel top strip)
                            let accentBarClass = "bg-blue-400/90 dark:bg-[#60A5FA]/80";
                            if (isPlaceholder) {
                              accentBarClass = "";
                            } else if (course.isCore) {
                              accentBarClass = "bg-[#094183] dark:bg-[#3B82F6]";
                            } else if (course.category === "Breadth") {
                              accentBarClass = "bg-stone-300 dark:bg-stone-600";
                            }

                            let cardSurfaceClass =
                              "border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03),0_4px_12px_rgba(28,25,23,0.015)] hover:border-black/[0.12] hover:shadow-[0_6px_20px_rgba(28,25,23,0.06)] dark:border-white/[0.07] dark:bg-[#1E1D1A] dark:shadow-[0_2px_10px_rgba(0,0,0,0.25)] dark:hover:border-white/[0.14] dark:hover:bg-[#23221E]";
                            if (hasCardError || isTechnicalFail) {
                              cardSurfaceClass =
                                "border-rose-300 bg-white ring-1 ring-rose-200/80 shadow-[0_1px_3px_rgba(225,29,72,0.06)] dark:border-rose-500/40 dark:bg-[#1E1D1A] dark:ring-rose-500/25";
                            } else if (hasCardWarning) {
                              cardSurfaceClass =
                                "border-amber-300 bg-white ring-1 ring-amber-200/70 dark:border-amber-500/40 dark:bg-[#1E1D1A] dark:ring-amber-500/25";
                            } else if (isPlaceholder) {
                              cardSurfaceClass =
                                "border-dashed border-stone-300 bg-white/60 hover:border-[#094183]/45 hover:bg-white dark:border-white/[0.14] dark:bg-white/[0.025] dark:hover:border-[#60A5FA]/45 dark:hover:bg-white/[0.05]";
                            } else if (course.isCore) {
                              cardSurfaceClass =
                                "border-[#094183]/20 bg-white shadow-[0_1px_2px_rgba(9,65,131,0.05),0_4px_14px_rgba(9,65,131,0.03)] hover:border-[#094183]/40 hover:shadow-[0_6px_20px_rgba(9,65,131,0.09)] dark:border-[#3B82F6]/25 dark:bg-[#1E1D1A] dark:shadow-[0_2px_12px_rgba(0,0,0,0.28)] dark:hover:border-[#60A5FA]/45 dark:hover:bg-[#23221E]";
                            }

                            const isDraggingThis = draggedItemKey === itemKey;
                            const isSwapTarget =
                              dragOverItemKey === itemKey &&
                              draggedItemKey !== null &&
                              draggedItemKey !== itemKey;

                            if (isSwapTarget) {
                              cardSurfaceClass =
                                "border-[#094183] bg-[#094183]/[0.04] ring-2 ring-[#094183]/45 shadow-md dark:border-[#60A5FA] dark:bg-[#60A5FA]/[0.1] dark:ring-[#60A5FA]/45";
                            }

                            const courseNote = planned.note;

                            return (
                              <div
                                key={itemKey}
                                draggable
                                onDragStart={(e) => {
                                  e.dataTransfer.setData(
                                    "application/x-unimelb-planned",
                                    itemKey
                                  );
                                  e.dataTransfer.effectAllowed = "move";
                                  setDraggedItemKey(itemKey);
                                }}
                                onDragEnd={() => {
                                  setDraggedItemKey(null);
                                  setDragOverItemKey(null);
                                  setDragOverSemesterId(null);
                                }}
                                onDragOver={(e) => {
                                  if (
                                    draggedItemKey &&
                                    draggedItemKey !== itemKey
                                  ) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    e.dataTransfer.dropEffect = "move";
                                    if (dragOverItemKey !== itemKey) {
                                      setDragOverItemKey(itemKey);
                                    }
                                    if (dragOverSemesterId !== null) {
                                      setDragOverSemesterId(null);
                                    }
                                  }
                                }}
                                onDragLeave={(e) => {
                                  if (
                                    !e.currentTarget.contains(
                                      e.relatedTarget as Node | null
                                    )
                                  ) {
                                    if (dragOverItemKey === itemKey) {
                                      setDragOverItemKey(null);
                                    }
                                  }
                                }}
                                onDrop={(e) => {
                                  const movedItemKey = e.dataTransfer.getData(
                                    "application/x-unimelb-planned"
                                  );
                                  if (
                                    movedItemKey &&
                                    movedItemKey !== itemKey
                                  ) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setDraggedItemKey(null);
                                    setDragOverItemKey(null);
                                    setDragOverSemesterId(null);
                                    onSwapCourses(movedItemKey, itemKey);
                                  }
                                }}
                                className={`group/card relative flex min-h-[124px] flex-col overflow-hidden rounded-2xl border transition-all sm:min-h-[156px] lg:cursor-grab lg:active:cursor-grabbing ${cardSurfaceClass} ${
                                  isDraggingThis
                                    ? "opacity-45 ring-1 ring-stone-300 dark:ring-stone-600"
                                    : ""
                                }`}
                              >
                                {/* Left 3px Category Accent Bar */}
                                {accentBarClass && (
                                  <div
                                    className={`absolute bottom-0 left-0 top-0 w-[3.5px] ${accentBarClass}`}
                                  />
                                )}

                                {isSwapTarget && (
                                  <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#094183]/[0.06] backdrop-blur-[1px]">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#094183] px-3 py-1 text-xs font-medium text-white shadow-md">
                                      <ArrowRightLeft className="h-3.5 w-3.5" />
                                      {t.dropToSwap}
                                    </span>
                                  </div>
                                )}

                                {/* Card Interior */}
                                <div className="flex flex-1 flex-col py-3 pl-3.5 pr-3 sm:py-3.5 sm:pl-4 sm:pr-3.5">
                                  {/* Row 1: Category Eyebrow + Subtle Actions */}
                                  <div className="flex items-center justify-between gap-2">
                                    {isPlaceholder ? (
                                      <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                                        {isZh
                                          ? `${t.slotBadge} · ${course.category}`
                                          : `SLOT · ${course.category}`}
                                      </span>
                                    ) : course.isCore ? (
                                      <span className="inline-flex items-center rounded-md bg-[#094183] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white dark:bg-[#2563EB]">
                                        {isZh ? "CS CORE" : "CS CORE"}
                                      </span>
                                    ) : course.category === "Science" ? (
                                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#094183]/80 dark:text-[#7CB4FF]/90">
                                        SCIENCE
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-medium uppercase tracking-wider text-stone-400 dark:text-stone-500">
                                        BREADTH
                                      </span>
                                    )}

                                    <div className="flex shrink-0 items-center gap-0.5">
                                      {!isPlaceholder ? (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onOpenAssessments(itemKey);
                                          }}
                                          title={
                                            isZh
                                              ? "打开单科评分权重与 Hurdle 计算器"
                                              : "Open Assessment Breakdown & Hurdle Calculator"
                                          }
                                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors sm:px-1.5 sm:py-0.5 sm:text-[10px] ${
                                            isTechnicalFail
                                              ? "bg-rose-600 text-white"
                                              : planned.assessments &&
                                                  planned.assessments.length > 0
                                                ? "bg-stone-100 text-stone-600 hover:bg-stone-200/70 hover:text-stone-900 dark:bg-white/[0.07] dark:text-stone-300 dark:hover:bg-white/[0.12] dark:hover:text-stone-100"
                                                : "text-stone-500 hover:bg-stone-100 hover:text-stone-700 dark:text-stone-400 dark:hover:bg-white/[0.07] dark:hover:text-stone-200 sm:text-stone-400"
                                          }`}
                                        >
                                          <Calculator className="h-3 w-3 sm:h-2.5 sm:w-2.5" />
                                          {planned.assessments &&
                                          planned.assessments.length > 0
                                            ? `${gradedAssessmentCount}/${planned.assessments.length}`
                                            : t.hurdleBtn}
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onOpenReplacePlaceholder(itemKey);
                                          }}
                                          title={t.replaceBtn}
                                          className="inline-flex items-center gap-1 rounded-md bg-[#094183]/[0.07] px-2 py-1 text-[11px] font-semibold text-[#094183] transition-colors hover:bg-[#094183]/15 dark:bg-[#60A5FA]/15 dark:text-[#7CB4FF] dark:hover:bg-[#60A5FA]/25 sm:py-0.5 sm:text-[10px]"
                                        >
                                          <ArrowRightLeft className="h-3 w-3 sm:h-2.5 sm:w-2.5" />
                                          {t.replaceBtn}
                                        </button>
                                      )}
                                      {/* Personal note (lit when present) */}
                                      {!isPlaceholder && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setNoteEditor({
                                              itemKey,
                                              courseCode: course.code,
                                              courseName: course.name,
                                              note: courseNote,
                                            });
                                          }}
                                          title={
                                            courseNote
                                              ? `${t.noteButtonTitle}: ${courseNote}`
                                              : t.noteButtonTitle
                                          }
                                          aria-label={t.noteButtonTitle}
                                          className={`relative rounded-md p-1.5 transition-colors sm:p-1 ${
                                            courseNote
                                              ? "text-amber-600 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/15"
                                              : "text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:text-stone-500 dark:hover:bg-white/[0.08] dark:hover:text-stone-200"
                                          }`}
                                        >
                                          <StickyNote className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                                          {courseNote && (
                                            <span className="absolute right-0.5 top-0.5 h-1 w-1 rounded-full bg-amber-500 dark:bg-amber-400" />
                                          )}
                                        </button>
                                      )}
                                      {/* Mobile/Tablet Touch Move-to-Semester Picker (replaces HTML5 drag on touchscreens) */}
                                      <label
                                        onClick={(e) => e.stopPropagation()}
                                        title={
                                          isZh
                                            ? "移动到其他学期"
                                            : "Move to another semester"
                                        }
                                        className="relative inline-flex cursor-pointer items-center justify-center rounded-md p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-[#094183] dark:text-stone-500 dark:hover:bg-white/[0.08] dark:hover:text-[#7CB4FF] lg:hidden"
                                      >
                                        <ArrowRightLeft className="h-3.5 w-3.5" />
                                        <select
                                          aria-label={
                                            isZh
                                              ? `移动 ${course.code} 到其他学期`
                                              : `Move ${course.code} to another semester`
                                          }
                                          value={semester.id}
                                          onChange={(e) => {
                                            const nextSem = e.target.value;
                                            if (nextSem !== semester.id) {
                                              onMoveCourse(itemKey, nextSem);
                                            }
                                          }}
                                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                                        >
                                          {visibleSemesters.map((opt) => (
                                            <option key={opt.id} value={opt.id}>
                                              {opt.label}
                                            </option>
                                          ))}
                                        </select>
                                      </label>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onRemoveCourse(itemKey);
                                        }}
                                        title={
                                          isZh ? "移除课程" : "Remove course"
                                        }
                                        aria-label={
                                          isZh ? "移除课程" : "Remove course"
                                        }
                                        className="rounded-md p-1.5 text-stone-400 opacity-75 transition-all hover:bg-rose-50 hover:text-rose-600 focus-visible:opacity-100 dark:text-stone-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 sm:p-1 sm:opacity-0 sm:group-hover/card:opacity-100"
                                      >
                                        <Trash2 className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Row 2: Code + Meta + Crisp Course Name */}
                                  <div className="mt-2 flex items-center gap-1.5 text-[11px] text-stone-400 dark:text-stone-500">
                                    <span className="font-mono font-semibold text-stone-800 dark:text-stone-200">
                                      {course.code}
                                    </span>
                                    <span>·</span>
                                    <span>L{course.level}</span>
                                    <span>·</span>
                                    <span className="tabular-nums">
                                      {course.credits} pts
                                    </span>
                                  </div>

                                  <p className="mt-0.5 line-clamp-2 text-[14px] font-semibold leading-snug text-stone-900 dark:text-[#F5F3EE]">
                                    {course.name}
                                  </p>

                                  {courseNote && (
                                    <p
                                      className="mt-1 line-clamp-1 border-l border-amber-300/70 pl-1.5 text-[10.5px] leading-snug text-stone-500 dark:border-amber-400/30 dark:text-stone-400"
                                      title={courseNote}
                                    >
                                      {courseNote}
                                    </p>
                                  )}

                                  {/* Technical Fail (NH) Alert */}
                                  {isTechnicalFail && (
                                    <div className="mt-2 flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30">
                                      <ShieldAlert className="h-3 w-3 shrink-0" />
                                      <span className="truncate">
                                        {t.nhCardBanner}
                                      </span>
                                    </div>
                                  )}

                                  {/* Course-level Validation Issues */}
                                  {cardIssues.length > 0 && (
                                    <div className="mt-2 flex flex-col gap-1">
                                      {cardIssues.map((issue) => {
                                        const isWaivableRule =
                                          issue.ruleId ===
                                            "PREREQUISITE_MISSING" ||
                                          issue.ruleId ===
                                            "PREREQUISITE_ORDER" ||
                                          issue.ruleId ===
                                            "PREREQUISITE_CREDITS" ||
                                          issue.ruleId ===
                                            "COREQUISITE_MISSING" ||
                                          issue.ruleId === "COREQUISITE_ORDER";
                                        const singleRelatedCode =
                                          issue.relatedCourseCodes?.length === 1
                                            ? issue.relatedCourseCodes[0]
                                            : null;

                                        return (
                                          <div
                                            key={issue.id}
                                            className={`flex items-start justify-between gap-1.5 rounded-lg px-2 py-1 text-[10px] font-medium leading-tight ${
                                              issue.severity === "error"
                                                ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30"
                                                : "bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30"
                                            }`}
                                          >
                                            <div className="flex items-start gap-1">
                                              {issue.severity === "error" ? (
                                                <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                                              ) : (
                                                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                              )}
                                              <span>{issue.message}</span>
                                            </div>
                                            {isWaivableRule && (
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  if (singleRelatedCode) {
                                                    onWaiveCourse(
                                                      singleRelatedCode
                                                    );
                                                  } else {
                                                    onWaivePrereqFor(
                                                      course.code
                                                    );
                                                  }
                                                }}
                                                className="shrink-0 rounded border border-rose-200 bg-white px-1.5 py-0.5 text-[9px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:bg-[#24231F] dark:text-rose-300 dark:hover:bg-rose-500/20"
                                              >
                                                {singleRelatedCode
                                                  ? `${t.ignoreBtn} ${singleRelatedCode}`
                                                  : t.waiveBtn}
                                              </button>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}

                                  {/* Row 3: Minimalist Bottom Score Bar */}
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="mt-auto pt-3"
                                  >
                                    <div className="flex items-center justify-between gap-2 border-t border-black/[0.05] pt-2.5 dark:border-white/[0.06]">
                                      {course.isPassFail ? (
                                        <>
                                          <div className="inline-flex rounded-lg bg-stone-100/90 p-0.5 dark:bg-white/[0.06]">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onUpdateScore(
                                                  itemKey,
                                                  planned.score !== null &&
                                                    planned.score >= 50
                                                    ? null
                                                    : 100
                                                )
                                              }
                                              className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                                                planned.score !== null &&
                                                planned.score >= 50
                                                  ? "bg-emerald-600 text-white shadow-2xs"
                                                  : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                                              }`}
                                            >
                                              {t.passOnlyBtn}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onUpdateScore(
                                                  itemKey,
                                                  planned.score !== null &&
                                                    planned.score < 50
                                                    ? null
                                                    : 0
                                                )
                                              }
                                              className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                                                planned.score !== null &&
                                                planned.score < 50
                                                  ? "bg-rose-600 text-white shadow-2xs"
                                                  : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                                              }`}
                                            >
                                              {t.failOnlyBtn}
                                            </button>
                                          </div>
                                          <span className="text-[10px] font-medium text-stone-400 dark:text-stone-500">
                                            {t.excludedFromWamBadge}
                                          </span>
                                        </>
                                      ) : (
                                        <>
                                          <div className="flex items-center gap-1.5">
                                            <input
                                              type="number"
                                              inputMode="numeric"
                                              min={0}
                                              max={100}
                                              step={1}
                                              placeholder={t.scorePlaceholder}
                                              value={planned.score ?? ""}
                                              onChange={(e) => {
                                                const raw = e.target.value;
                                                if (raw === "") {
                                                  onUpdateScore(itemKey, null);
                                                  return;
                                                }
                                                const parsed = Number(raw);
                                                if (!Number.isNaN(parsed)) {
                                                  const clamped = Math.max(
                                                    0,
                                                    Math.min(100, parsed)
                                                  );
                                                  onUpdateScore(
                                                    itemKey,
                                                    clamped
                                                  );
                                                }
                                              }}
                                              className="w-16 rounded-lg border border-transparent bg-stone-100/80 px-2.5 py-1.5 text-base font-semibold tabular-nums text-stone-900 placeholder:text-xs placeholder:font-normal placeholder:text-stone-400 transition-colors hover:bg-stone-100 focus:border-[#094183]/40 focus:bg-white focus:outline-none dark:bg-white/[0.06] dark:text-[#F5F3EE] dark:placeholder:text-stone-500 dark:hover:bg-white/[0.09] dark:focus:border-[#60A5FA]/50 dark:focus:bg-[#272622] sm:w-14 sm:px-2 sm:py-1 sm:text-xs"
                                            />
                                            {grade && (
                                              <span
                                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                                  grade === "NH" || grade === "N"
                                                    ? "bg-rose-600 text-white"
                                                    : "bg-stone-100 text-stone-600 dark:bg-white/[0.07] dark:text-stone-300"
                                                }`}
                                              >
                                                {grade}
                                              </span>
                                            )}
                                          </div>

                                          <button
                                            type="button"
                                            onClick={() =>
                                              onUpdateGradeStatus(
                                                itemKey,
                                                planned.gradeStatus === "actual"
                                                  ? "expected"
                                                  : "actual"
                                              )
                                            }
                                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-colors sm:px-2 sm:py-1 sm:text-[10px] ${
                                              planned.gradeStatus === "actual"
                                                ? "bg-stone-100/90 text-stone-500 hover:bg-stone-200/75 hover:text-stone-800 dark:bg-white/[0.06] dark:text-stone-400 dark:hover:bg-white/[0.11] dark:hover:text-stone-200"
                                                : "bg-amber-50/95 text-amber-800 ring-1 ring-amber-200/70 hover:bg-amber-100/75 dark:bg-amber-400/12 dark:text-amber-300 dark:ring-amber-400/25 dark:hover:bg-amber-400/20"
                                            }`}
                                            title={
                                              isZh
                                                ? "点击切换实际分 / 预期分"
                                                : "Toggle Actual vs Expected"
                                            }
                                          >
                                            {planned.gradeStatus ===
                                            "actual" ? (
                                              <>
                                                <CheckCircle2 className="h-2.5 w-2.5 text-stone-400 dark:text-stone-500" />
                                                {t.actualStatus}
                                              </>
                                            ) : (
                                              <>
                                                <Sparkles className="h-2.5 w-2.5" />
                                                {t.expectedStatus}
                                              </>
                                            )}
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}

                          {/* Ghost "+ Add Subject" Slot Cards */}
                          {Array.from({ length: emptySlotCount }).map(
                            (_, idx) => {
                              const isOverloadSlot =
                                items.length + idx >= defaultSlotCount;
                              return (
                                <div
                                  key={`empty-${semester.id}-${idx}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenCatalogForSemester(semester.id);
                                  }}
                                  role="button"
                                  tabIndex={0}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      onOpenCatalogForSemester(semester.id);
                                    }
                                  }}
                                  className={`group/slot relative flex min-h-[58px] cursor-pointer flex-row items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-3 transition-all sm:min-h-[156px] sm:flex-col sm:gap-1.5 sm:p-4 ${
                                    isAtCreditCap
                                      ? "border-black/[0.06] bg-white/40 text-stone-400 hover:border-black/15 dark:border-white/[0.07] dark:bg-white/[0.02] dark:text-stone-500 dark:hover:border-white/[0.15]"
                                      : isOverloadSlot
                                        ? "border-amber-300/70 bg-amber-50/30 text-amber-700 hover:border-amber-400 hover:bg-amber-50/60 dark:border-amber-500/35 dark:bg-amber-500/[0.06] dark:text-amber-300 dark:hover:border-amber-400/60 dark:hover:bg-amber-500/[0.12]"
                                        : "border-black/[0.10] bg-white/45 text-stone-400 hover:border-[#094183]/35 hover:bg-white hover:text-[#094183] dark:border-white/[0.1] dark:bg-white/[0.02] dark:text-stone-500 dark:hover:border-[#60A5FA]/45 dark:hover:bg-white/[0.05] dark:hover:text-[#7CB4FF]"
                                  }`}
                                >
                                  {canRemoveEmptySlot && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onUpdateSemesterSlotLimit(
                                          semester.id,
                                          Math.max(
                                            items.length,
                                            totalVisibleSlots - 1
                                          )
                                        );
                                      }}
                                      title={t.removeEmptySlotTitle}
                                      aria-label={t.removeEmptySlotTitle}
                                      className="absolute right-2.5 top-2.5 rounded-md p-1 text-stone-400 opacity-75 transition-all hover:bg-rose-50 hover:text-rose-600 focus-visible:opacity-100 dark:text-stone-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 sm:opacity-0 sm:group-hover/slot:opacity-100"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  <span
                                    className={`flex h-7 w-7 items-center justify-center rounded-full bg-white ring-1 transition-all dark:bg-[#24231F] ${
                                      isAtCreditCap
                                        ? "text-emerald-500 ring-black/[0.06] dark:text-emerald-400 dark:ring-white/[0.08]"
                                        : isOverloadSlot
                                          ? "text-amber-600 ring-amber-200 group-hover/slot:bg-amber-500 group-hover/slot:text-white group-hover/slot:ring-amber-500 dark:text-amber-300 dark:ring-amber-500/30"
                                          : "text-stone-400 ring-black/[0.08] group-hover/slot:bg-[#094183] group-hover/slot:text-white group-hover/slot:ring-[#094183] dark:text-stone-400 dark:ring-white/[0.1] dark:group-hover/slot:bg-[#1D5BB8] dark:group-hover/slot:ring-[#1D5BB8]"
                                    }`}
                                  >
                                    {isAtCreditCap ? (
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                    ) : (
                                      <Plus className="h-3.5 w-3.5" />
                                    )}
                                  </span>
                                  <span className="text-[11px] font-medium">
                                    {isAtCreditCap
                                      ? t.creditCapSlotLabel
                                      : isOverloadSlot
                                        ? t.addOverloadSlot
                                        : t.addSubjectSlot}
                                  </span>
                                </div>
                              );
                            }
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {noteEditor && (
        <CourseNoteModal
          locale={locale}
          courseCode={noteEditor.courseCode}
          courseName={noteEditor.courseName}
          initialNote={noteEditor.note}
          onSave={(note) => {
            onUpdateCourseNote(noteEditor.itemKey, note);
            setNoteEditor(null);
          }}
          onClose={() => setNoteEditor(null)}
        />
      )}
    </section>
  );
}
