"use client";

import { useState } from "react";
import {
  Trash2,
  CalendarPlus,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  AlertTriangle,
  Gauge,
  GitBranch,
  X,
  ArrowRightLeft,
  ShieldCheck,
  Calculator,
  ShieldAlert,
  GripVertical,
  Plus,
  Minus,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type {
  Course,
  GradeStatus,
  PlannedCourse,
  SemesterSlot,
} from "@/lib/types";
import { getPlannedItemKey } from "@/lib/types";
import { calculateAssessmentSummary } from "@/lib/assessments";
import { formatPrerequisiteRule } from "@/lib/prerequisites";
import { getUnimelbGrade } from "@/lib/wam";
import { OPTIONAL_SEMESTERS } from "@/lib/semesters";
import {
  VALIDATION_RULES,
  getSemesterCreditLimits,
  type CourseDependencyChain,
  type ValidationResult,
} from "@/lib/validator";
import { UI_TEXT, type Locale } from "@/lib/i18n";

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
  selectedCourseCode: string | null;
  dependencyChain: CourseDependencyChain | null;
  onToggleSelectCourse: (courseCode: string) => void;
  onClearSelectedCourse: () => void;
  allowOverload: boolean;
  onToggleAllowOverload: () => void;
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
}

function getSemesterShortTitle(semester: SemesterSlot, locale: Locale): string {
  if (locale === "zh") {
    switch (semester.term) {
      case "S1":
        return "Semester 1（第一学期）";
      case "S2":
        return "Semester 2（第二学期）";
      case "Summer":
        return "Summer Term（夏季学期）";
      case "Winter":
        return "Winter Term（冬季学期）";
    }
  }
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
  selectedCourseCode,
  dependencyChain,
  onToggleSelectCourse,
  onClearSelectedCourse,
  allowOverload,
  onToggleAllowOverload,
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
}: SemesterBoardProps) {
  const t = UI_TEXT[locale];
  const [dragOverSemesterId, setDragOverSemesterId] = useState<string | null>(
    null
  );
  const [draggedItemKey, setDraggedItemKey] = useState<string | null>(null);
  const [dragOverItemKey, setDragOverItemKey] = useState<string | null>(null);
  const [collapsedYears, setCollapsedYears] = useState<Set<number>>(
    () => new Set()
  );

  const enabledSet = new Set(enabledOptionalSemesters);
  const isAtCreditCap = totalCredits >= VALIDATION_RULES.TOTAL_MAX_CREDITS;
  const prereqSet = new Set(dependencyChain?.allPrerequisites ?? []);
  const unlockSet = new Set(dependencyChain?.allUnlocks ?? []);
  const coreqSet = new Set(dependencyChain?.corequisites ?? []);
  const antireqSet = new Set(dependencyChain?.antirequisites ?? []);
  const selectedCourse = selectedCourseCode
    ? courseMap.get(selectedCourseCode)
    : undefined;
  const selectedPrereqText = selectedCourse
    ? formatPrerequisiteRule(selectedCourse.prerequisites)
    : "";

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
    <section className="flex flex-1 flex-col gap-4">
      {/* Toolbar: Optional Summer/Winter Terms + Allow Overload Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <CalendarPlus className="h-3.5 w-3.5 text-[#094183]" />
            <span>{t.optionalTerms}</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {OPTIONAL_SEMESTERS.map((sem) => {
              const active = enabledSet.has(sem.id);
              const shortLabel =
                locale === "zh"
                  ? `大${sem.year === 1 ? "一" : sem.year === 2 ? "二" : "三"}${sem.term === "Summer" ? "夏" : "冬"}`
                  : `Y${sem.year} ${sem.term === "Summer" ? "Sum" : "Win"}`;
              return (
                <button
                  key={sem.id}
                  type="button"
                  title={sem.label}
                  onClick={() => onToggleOptionalSemester(sem.id)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-all ${
                    active
                      ? "border-[#094183] bg-[#094183] text-white shadow-xs"
                      : "border-slate-200/80 bg-slate-50/80 text-slate-600 hover:border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  {active ? "− " : "+ "}
                  {shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Allow Overload Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={allowOverload}
          onClick={onToggleAllowOverload}
          title="Standard semesters: 50 → 62.5 pts; Summer/Winter: 25 → 37.5 pts (UniMelb overload cap)"
          className={`flex shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
            allowOverload
              ? "border-amber-300 bg-amber-50 text-amber-900"
              : "border-slate-200/80 bg-slate-50/80 text-slate-600 hover:border-slate-300 hover:bg-slate-100"
          }`}
        >
          <Gauge className="h-3.5 w-3.5" />
          <span>{t.allowOverload}</span>
          <span
            className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
              allowOverload ? "bg-amber-500" : "bg-slate-300"
            }`}
          >
            <span
              className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                allowOverload ? "translate-x-3.5" : "translate-x-0.5"
              }`}
            />
          </span>
        </button>
      </div>

      {/* Waived Prerequisites / Prior Study Exemptions Bar */}
      {(waivedCourses.length > 0 || waivedPrereqFor.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t.exemptionsWaivers}
          </span>
          {waivedCourses.map((code) => (
            <span
              key={`waived-course-${code}`}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
            >
              {t.priorStudy} <strong className="font-mono">{code}</strong>
              <button
                type="button"
                onClick={() => onRemoveWaivedCourse(code)}
                title={`Restore ${code} prerequisite check`}
                className="ml-0.5 rounded-full p-0.5 text-emerald-600 transition-colors hover:bg-emerald-100 hover:text-emerald-900"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {waivedPrereqFor.map((code) => (
            <span
              key={`waived-for-${code}`}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
            >
              {t.waivedPrereqFor} <strong className="font-mono">{code}</strong>
              <button
                type="button"
                onClick={() => onRemoveWaivedPrereqFor(code)}
                title={`Restore prerequisite check for ${code}`}
                className="ml-0.5 rounded-full p-0.5 text-emerald-600 transition-colors hover:bg-emerald-100 hover:text-emerald-900"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Dependency Chain Highlight Legend (visible when a course card is selected) */}
      {selectedCourseCode && dependencyChain && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#094183]/25 bg-[#094183]/[0.04] px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#094183]">
              <GitBranch className="h-3.5 w-3.5" />
              {selectedCourseCode}
              {selectedCourse ? ` · ${selectedCourse.name}` : ""}
            </span>

            <span className="inline-flex items-center gap-1 rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-800">
              <span className="h-2 w-2 rounded-full bg-violet-500" />
              {t.prereqLabel}{" "}
              {selectedPrereqText
                ? selectedPrereqText
                : dependencyChain.allPrerequisites.length > 0
                  ? dependencyChain.allPrerequisites.join(", ")
                  : t.none}
            </span>

            {dependencyChain.corequisites.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800">
                <span className="h-2 w-2 rounded-full bg-sky-500" />
                {t.coreqLabel} {dependencyChain.corequisites.join(", ")}
              </span>
            )}

            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {t.unlocksLabel}{" "}
              {dependencyChain.allUnlocks.length > 0
                ? dependencyChain.allUnlocks.join(", ")
                : t.none}
            </span>

            {dependencyChain.antirequisites.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                {t.cannotCombine} {dependencyChain.antirequisites.join(", ")}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClearSelectedCourse}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-100"
          >
            <X className="h-3 w-3" />
            {t.clearSelection}
          </button>
        </div>
      )}

      {/* Year-Grouped Full-Width Horizontal Planner Rows (UniMelb Official Planner Style) */}
      <div className="flex flex-col gap-5">
        {years.map((year) => {
          const yearSemesters = visibleSemesters.filter((s) => s.year === year);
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
          const yearTitle =
            locale === "zh"
              ? `第 ${year} 年 (Year ${year})`
              : `Year ${year}`;

          return (
            <div
              key={year}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5"
            >
              {/* Year Section Header */}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => toggleYearCollapse(year)}
                  className="flex items-center gap-2 text-left group"
                >
                  <h2 className="text-base font-bold tracking-tight text-slate-900">
                    {yearTitle}
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-500">
                    {yearCredits} pts
                  </span>
                  <span className="rounded-md p-1 text-slate-400 transition-colors group-hover:bg-slate-100 group-hover:text-slate-700">
                    {isCollapsed ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronUp className="h-4 w-4" />
                    )}
                  </span>
                </button>
              </div>

              {/* Semesters inside this Year */}
              {!isCollapsed && (
                <div className="mt-4 flex flex-col gap-5">
                  {yearSemesters.map((semester) => {
                    const items = plannedCourses.filter(
                      (p) => p.semesterId === semester.id
                    );
                    const semCredits = items.reduce(
                      (acc, item) =>
                        acc + (courseMap.get(item.courseCode)?.credits ?? 0),
                      0
                    );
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
                        className={`rounded-xl p-2.5 transition-all ${
                          isDragOver
                            ? "bg-[#094183]/[0.05] ring-2 ring-[#094183]/40"
                            : hasSemError
                              ? "bg-rose-50/40 ring-1 ring-rose-300"
                              : isSelected
                                ? "bg-slate-50/70 ring-1 ring-slate-200/80"
                                : "bg-transparent"
                        }`}
                      >
                        {/* Semester Row Header: Title (+ Remove button for Summer/Winter) on left, Credits on right */}
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-semibold text-slate-700">
                              {getSemesterShortTitle(semester, locale)}
                            </h3>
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
                                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 transition-colors hover:border-[#094183]/40 hover:bg-[#094183]/5 hover:text-[#094183]"
                              >
                                <Plus className="h-3 w-3" />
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
                                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                              >
                                <Minus className="h-3 w-3" />
                                {t.removeTermBtn}
                              </button>
                            )}
                          </div>

                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                              hasSemError
                                ? "bg-rose-100 text-rose-800"
                                : hasSemWarning
                                  ? "bg-amber-100 text-amber-800"
                                  : "text-slate-400"
                            }`}
                          >
                            {semCredits} / {limits.activeMax} pts
                          </span>
                        </div>

                        {/* Semester-level validation banner (overload) */}
                        {semIssues.length > 0 && (
                          <div className="mb-2.5 flex flex-col gap-1">
                            {semIssues.map((issue) => (
                              <div
                                key={issue.id}
                                className={`flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                                  issue.severity === "error"
                                    ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                                    : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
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

                        {/* 4-Column Horizontal Course Cards Grid */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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

                            const isSelectedCard =
                              !isPlaceholder &&
                              selectedCourseCode === course.code;
                            const isCoreqCard =
                              !isPlaceholder && coreqSet.has(course.code);
                            const isAntireqCard =
                              !isPlaceholder && antireqSet.has(course.code);
                            const isPrereqCard =
                              !isPlaceholder &&
                              !isCoreqCard &&
                              prereqSet.has(course.code);
                            const isUnlockCard =
                              !isPlaceholder && unlockSet.has(course.code);
                            const isDimmed =
                              selectedCourseCode !== null &&
                              !isSelectedCard &&
                              !isPrereqCard &&
                              !isCoreqCard &&
                              !isAntireqCard &&
                              !isUnlockCard;

                            // Top band styling (official planner card anatomy, refined UniMelb palette)
                            let topBandClass =
                              "bg-[#094183]/[0.08] text-[#094183]";
                            let topBandLabel = course.category.toUpperCase();
                            if (isPlaceholder) {
                              topBandClass = "bg-slate-100 text-slate-600";
                              topBandLabel =
                                locale === "zh"
                                  ? `${t.slotBadge} · ${course.category}`
                                  : `SLOT · ${course.category.toUpperCase()}`;
                            } else if (course.isCore) {
                              topBandClass = "bg-amber-100/90 text-amber-900";
                              topBandLabel =
                                locale === "zh" ? "CS 专业必修" : "CS CORE";
                            } else if (course.category === "Breadth") {
                              topBandClass = "bg-teal-100/75 text-teal-800";
                              topBandLabel = "BREADTH";
                            }

                            let cardRingClass =
                              "border-slate-200/90 bg-white hover:border-slate-300 shadow-[0_1px_2px_rgba(15,23,42,0.04)]";
                            if (isSelectedCard) {
                              cardRingClass =
                                "border-[#094183] bg-white ring-2 ring-[#094183]/30 shadow-sm";
                            } else if (isAntireqCard) {
                              cardRingClass =
                                "border-rose-400 bg-rose-50/40 ring-2 ring-rose-300/70";
                            } else if (isCoreqCard) {
                              cardRingClass =
                                "border-sky-400 bg-sky-50/40 ring-2 ring-sky-300/70";
                            } else if (isPrereqCard) {
                              cardRingClass =
                                "border-violet-400 bg-violet-50/40 ring-2 ring-violet-300/70";
                            } else if (isUnlockCard) {
                              cardRingClass =
                                "border-emerald-400 bg-emerald-50/40 ring-2 ring-emerald-300/70";
                            } else if (hasCardError || isTechnicalFail) {
                              cardRingClass =
                                "border-rose-300 bg-white ring-1 ring-rose-200";
                            } else if (hasCardWarning) {
                              cardRingClass =
                                "border-amber-300 bg-white ring-1 ring-amber-200/70";
                            } else if (isPlaceholder) {
                              cardRingClass =
                                "border-dashed border-slate-300 bg-slate-50/60 hover:border-[#094183]/50 hover:bg-white";
                            }

                            const isDraggingThis = draggedItemKey === itemKey;
                            const isSwapTarget =
                              dragOverItemKey === itemKey &&
                              draggedItemKey !== null &&
                              draggedItemKey !== itemKey;

                            if (isSwapTarget) {
                              cardRingClass =
                                "border-[#094183] bg-[#094183]/[0.05] ring-2 ring-[#094183]/50 shadow-md";
                            }

                            return (
                              <div
                                key={itemKey}
                                draggable
                                onDragStart={(e) => {
                                  e.stopPropagation();
                                  setDraggedItemKey(itemKey);
                                  e.dataTransfer.setData(
                                    "application/x-unimelb-planned",
                                    itemKey
                                  );
                                  e.dataTransfer.effectAllowed = "move";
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
                                    setDragOverItemKey((prev) =>
                                      prev === itemKey ? null : prev
                                    );
                                  }
                                }}
                                onDrop={(e) => {
                                  const movedItemKey =
                                    e.dataTransfer.getData(
                                      "application/x-unimelb-planned"
                                    ) || draggedItemKey;
                                  if (movedItemKey && movedItemKey !== itemKey) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setDraggedItemKey(null);
                                    setDragOverItemKey(null);
                                    setDragOverSemesterId(null);
                                    onSwapCourses(movedItemKey, itemKey);
                                  }
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isPlaceholder) {
                                    onToggleSelectCourse(course.code);
                                  }
                                }}
                                title={
                                  isPlaceholder
                                    ? "Drag to move or drop onto another card to swap, or click Replace"
                                    : "Drag to move or drop onto another card to swap, or click to highlight dependency chain"
                                }
                                className={`relative flex min-h-[168px] cursor-grab flex-col overflow-hidden rounded-xl border transition-all active:cursor-grabbing ${cardRingClass} ${
                                  isDraggingThis
                                    ? "scale-[0.98] opacity-50"
                                    : isDimmed
                                      ? "opacity-40 hover:opacity-85"
                                      : ""
                                }`}
                              >
                                {isSwapTarget && (
                                  <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#094183]/[0.08] backdrop-blur-[0.5px]">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#094183] px-3 py-1 text-xs font-semibold text-white shadow-md">
                                      <ArrowRightLeft className="h-3.5 w-3.5" />
                                      {t.dropToSwap}
                                    </span>
                                  </div>
                                )}
                                {/* Card Colored Top Header Band */}
                                <div
                                  className={`flex items-center justify-between gap-1.5 px-3 py-1.5 ${topBandClass}`}
                                >
                                  <div className="flex min-w-0 items-center gap-1">
                                    <GripVertical className="h-3 w-3 shrink-0 opacity-45" />
                                    <span className="truncate text-[10px] font-bold tracking-wider">
                                      {topBandLabel}
                                    </span>
                                    {isSelectedCard && (
                                      <span className="rounded-full bg-[#094183] px-1.5 py-0.2 text-[9px] font-semibold text-white">
                                        {t.selectedBadge}
                                      </span>
                                    )}
                                    {isAntireqCard && (
                                      <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[9px] font-semibold text-white">
                                        {t.conflictBadge}
                                      </span>
                                    )}
                                    {isCoreqCard && (
                                      <span className="rounded-full bg-sky-600 px-1.5 py-0.2 text-[9px] font-semibold text-white">
                                        {t.coreqBadge}
                                      </span>
                                    )}
                                    {isPrereqCard && (
                                      <span className="rounded-full bg-violet-600 px-1.5 py-0.2 text-[9px] font-semibold text-white">
                                        {t.prereqBadge}
                                      </span>
                                    )}
                                    {isUnlockCard && (
                                      <span className="rounded-full bg-emerald-600 px-1.5 py-0.2 text-[9px] font-semibold text-white">
                                        {t.unlocksBadge}
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex shrink-0 items-center gap-1">
                                    {!isPlaceholder ? (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onOpenAssessments(itemKey);
                                        }}
                                        title="Open Assessment Breakdown & Hurdle Calculator"
                                        className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                                          isTechnicalFail
                                            ? "bg-rose-600 text-white"
                                            : "bg-white/75 text-slate-700 hover:bg-white"
                                        }`}
                                      >
                                        <Calculator className="h-2.5 w-2.5" />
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
                                        className="inline-flex items-center gap-0.5 rounded bg-white/85 px-1.5 py-0.5 text-[10px] font-semibold text-[#094183] transition-colors hover:bg-white"
                                      >
                                        <ArrowRightLeft className="h-2.5 w-2.5" />
                                        {t.replaceBtn}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onRemoveCourse(itemKey);
                                      }}
                                      title="Remove course"
                                      className="rounded p-0.5 opacity-60 transition-all hover:bg-white/80 hover:text-rose-600 hover:opacity-100"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>

                                {/* Card Main Body */}
                                <div className="flex flex-1 flex-col p-3">
                                  {/* Code | Level | Credits line */}
                                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                                    <span className="font-mono font-bold text-slate-800">
                                      {course.code}
                                    </span>
                                    <span className="text-slate-300">|</span>
                                    <span>Level {course.level}</span>
                                    <span className="text-slate-300">|</span>
                                    <span className="tabular-nums">
                                      {course.credits} pts
                                    </span>
                                  </div>

                                  {/* Bold Course Title */}
                                  <p className="mt-1 line-clamp-2 text-[13px] font-semibold leading-snug text-slate-900">
                                    {course.name}
                                  </p>

                                  {/* Offered Term Chips */}
                                  {!isPlaceholder && (
                                    <div className="mt-2 flex flex-wrap gap-1">
                                      {course.semesters.map((term) => (
                                        <span
                                          key={term}
                                          className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500"
                                        >
                                          {term}
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  {/* Technical Fail (NH) Alert */}
                                  {isTechnicalFail && (
                                    <div className="mt-2 flex items-center gap-1 rounded-md bg-rose-100 px-2 py-1 text-[10px] font-semibold text-rose-800">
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
                                            className={`flex items-start justify-between gap-1.5 rounded-md px-2 py-1 text-[10px] font-medium leading-tight ${
                                              issue.severity === "error"
                                                ? "bg-rose-50 text-rose-800 ring-1 ring-rose-200/80"
                                                : "bg-amber-50 text-amber-900 ring-1 ring-amber-200/80"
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
                                                className="shrink-0 rounded border border-rose-300 bg-white px-1.5 py-0.5 text-[9px] font-bold text-rose-700 hover:bg-rose-50"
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

                                  {/* Bottom Controls Row (Pinned to bottom via mt-auto) */}
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="mt-auto pt-3"
                                  >
                                    <div className="flex items-center justify-between gap-1.5 border-t border-slate-100 pt-2.5">
                                    <div className="flex items-center gap-1">
                                      <input
                                        type="number"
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
                                            onUpdateScore(itemKey, clamped);
                                          }
                                        }}
                                        className="w-13 rounded-md border border-slate-200 bg-slate-50/70 px-1.5 py-1 text-[11px] font-semibold tabular-nums text-slate-900 focus:border-[#094183] focus:bg-white focus:outline-none"
                                      />
                                      {grade && (
                                        <span
                                          className={`rounded px-1 py-0.5 text-[9px] font-bold ${
                                            grade === "NH" || grade === "N"
                                              ? "bg-rose-600 text-white"
                                              : "bg-slate-100 text-slate-700"
                                          }`}
                                        >
                                          {grade}
                                        </span>
                                      )}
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
                                        className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-1 text-[10px] font-medium transition-colors ${
                                          planned.gradeStatus === "actual"
                                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                            : "border-amber-200 bg-amber-50 text-amber-700"
                                        }`}
                                        title="Toggle Actual vs Expected"
                                      >
                                        {planned.gradeStatus === "actual" ? (
                                          <>
                                            <CheckCircle2 className="h-2.5 w-2.5" />
                                            {t.actualStatus}
                                          </>
                                        ) : (
                                          <>
                                            <Sparkles className="h-2.5 w-2.5" />
                                            {t.expectedStatus}
                                          </>
                                        )}
                                      </button>
                                    </div>

                                    <select
                                      aria-label={`Move ${course.code} to semester`}
                                      value={planned.semesterId}
                                      onChange={(e) =>
                                        onMoveCourse(itemKey, e.target.value)
                                      }
                                      className="max-w-[82px] truncate rounded-md border border-slate-200 bg-white px-1 py-1 text-[10px] text-slate-500 focus:border-[#094183] focus:outline-none"
                                    >
                                      {visibleSemesters.map((s) => (
                                        <option key={s.id} value={s.id}>
                                          {s.id}
                                        </option>
                                      ))}
                                    </select>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}

                          {/* Ghost "+ Add Subject" Slot Cards to visually complete the grid */}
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
                                  className={`group relative flex min-h-[168px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed p-4 transition-all ${
                                    isAtCreditCap
                                      ? "border-slate-200/70 bg-slate-50/30 text-slate-400 hover:border-slate-300 hover:bg-slate-50/70"
                                      : isOverloadSlot
                                        ? "border-amber-300/80 bg-amber-50/30 text-amber-700 hover:border-amber-400 hover:bg-amber-50/70"
                                        : "border-slate-200/90 bg-slate-50/40 text-slate-400 hover:border-[#094183]/45 hover:bg-[#094183]/[0.025] hover:text-[#094183]"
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
                                      className="absolute right-2 top-2 rounded-md p-1 text-slate-300 transition-colors hover:bg-rose-50 hover:text-rose-600 group-hover:text-slate-400"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  <span
                                    className={`flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-2xs ring-1 transition-all ${
                                      isAtCreditCap
                                        ? "text-slate-300 ring-slate-200/80"
                                        : isOverloadSlot
                                          ? "text-amber-600 ring-amber-200 group-hover:bg-amber-500 group-hover:text-white group-hover:ring-amber-500"
                                          : "text-slate-400 ring-slate-200/90 group-hover:bg-[#094183] group-hover:text-white group-hover:ring-[#094183]"
                                    }`}
                                  >
                                    {isAtCreditCap ? (
                                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                    ) : (
                                      <Plus className="h-4 w-4" />
                                    )}
                                  </span>
                                  <span className="text-xs font-medium">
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
    </section>
  );
}
