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
} from "lucide-react";
import type { Course, GradeStatus, PlannedCourse, SemesterSlot } from "@/lib/types";
import { getPlannedItemKey } from "@/lib/types";
import { calculateAssessmentSummary } from "@/lib/assessments";
import { formatPrerequisiteRule } from "@/lib/prerequisites";
import { getUnimelbGrade } from "@/lib/wam";
import { OPTIONAL_SEMESTERS } from "@/lib/semesters";
import {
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
  selectedCourseCode: string | null;
  dependencyChain: CourseDependencyChain | null;
  onToggleSelectCourse: (courseCode: string) => void;
  onClearSelectedCourse: () => void;
  allowOverload: boolean;
  onToggleAllowOverload: () => void;
  waivedCourses: string[];
  waivedPrereqFor: string[];
  onWaiveCourse: (courseCode: string) => void;
  onRemoveWaivedCourse: (courseCode: string) => void;
  onWaivePrereqFor: (courseCode: string) => void;
  onRemoveWaivedPrereqFor: (courseCode: string) => void;
  validation: ValidationResult;
  onRemoveCourse: (itemKey: string) => void;
  onMoveCourse: (itemKey: string, targetSemesterId: string) => void;
  onAddCourse: (courseCode: string, semesterId: string) => void;
  onUpdateScore: (itemKey: string, score: number | null) => void;
  onUpdateGradeStatus: (itemKey: string, status: GradeStatus) => void;
  onOpenReplacePlaceholder: (itemKey: string) => void;
  onOpenAssessments: (itemKey: string) => void;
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
  selectedCourseCode,
  dependencyChain,
  onToggleSelectCourse,
  onClearSelectedCourse,
  allowOverload,
  onToggleAllowOverload,
  waivedCourses,
  waivedPrereqFor,
  onWaiveCourse,
  onRemoveWaivedCourse,
  onWaivePrereqFor,
  onRemoveWaivedPrereqFor,
  validation,
  onRemoveCourse,
  onMoveCourse,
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
  const enabledSet = new Set(enabledOptionalSemesters);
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

      {/* Semester Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {visibleSemesters.map((semester) => {
          const items = plannedCourses.filter((p) => p.semesterId === semester.id);
          const semCredits = items.reduce(
            (acc, item) => acc + (courseMap.get(item.courseCode)?.credits ?? 0),
            0
          );
          const isSelected = semester.id === selectedSemesterId;
          const limits = getSemesterCreditLimits(semester, allowOverload);
          const semIssues = validation.semesterIssues[semester.id] ?? [];
          const hasSemError = semIssues.some((i) => i.severity === "error");
          const hasSemWarning = semIssues.some((i) => i.severity === "warning");

          const isDragOver = dragOverSemesterId === semester.id;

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
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setDragOverSemesterId(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverSemesterId(null);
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
              className={`flex min-h-[224px] cursor-pointer flex-col rounded-2xl border bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all ${
                isDragOver
                  ? "border-[#094183] bg-[#094183]/[0.03] ring-2 ring-[#094183]/40"
                  : hasSemError
                    ? "border-rose-400 ring-2 ring-rose-100"
                    : isSelected
                      ? "border-[#094183]/70 ring-2 ring-[#094183]/12"
                      : "border-slate-200/80 hover:border-slate-300"
              }`}
            >
              {/* Semester Header */}
              <div
                className={`flex items-center justify-between rounded-t-2xl border-b px-4 py-3 ${
                  hasSemError
                    ? "border-rose-200 bg-rose-50/70"
                    : isSelected
                      ? "border-[#094183]/15 bg-[#094183]/[0.035]"
                      : "border-slate-100 bg-slate-50/50"
                }`}
              >
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {semester.label}
                  </h2>
                  {isSelected && (
                    <span className="rounded-full bg-[#094183] px-2 py-0.5 text-[10px] font-semibold text-white">
                      {t.targetBadge}
                    </span>
                  )}
                </div>
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${
                    hasSemError
                      ? "bg-rose-100 text-rose-800"
                      : hasSemWarning
                        ? "bg-amber-100 text-amber-800"
                        : "text-slate-500"
                  }`}
                >
                  {semCredits} / {limits.activeMax} pts
                </span>
              </div>

              {/* Semester-level validation banner (overload) */}
              {semIssues.length > 0 && (
                <div className="flex flex-col gap-1 border-b border-slate-100 px-3 py-2">
                  {semIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className={`flex items-start gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium ${
                        issue.severity === "error"
                          ? "bg-rose-50 text-rose-700"
                          : "bg-amber-50 text-amber-800"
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

              {/* Course Cards List */}
              <div className="flex flex-1 flex-col gap-2.5 p-3">
                {items.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-200/90 bg-slate-50/40 p-6 text-center transition-colors hover:border-[#094183]/30 hover:bg-[#094183]/[0.015]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-slate-300 shadow-xs ring-1 ring-slate-200/80">
                      +
                    </span>
                    <span className="max-w-[220px] text-xs leading-relaxed text-slate-400">
                      {t.emptySemesterHint}
                    </span>
                  </div>
                ) : (
                  items.map((planned) => {
                    const course = courseMap.get(planned.courseCode);
                    if (!course) return null;
                    const itemKey = getPlannedItemKey(planned);
                    const isPlaceholder = Boolean(course.isPlaceholder);
                    const assessmentSummary =
                      planned.assessments && planned.assessments.length > 0
                        ? calculateAssessmentSummary(planned.assessments)
                        : null;
                    const isTechnicalFail = Boolean(
                      assessmentSummary?.isTechnicalFail
                    );
                    const gradedAssessmentCount =
                      planned.assessments?.filter((a) => a.score !== null)
                        .length ?? 0;
                    const grade = isTechnicalFail
                      ? "NH"
                      : getUnimelbGrade(planned.score);
                    const cardIssues = validation.courseIssues[course.code] ?? [];
                    const hasCardError = cardIssues.some(
                      (i) => i.severity === "error"
                    );
                    const hasCardWarning = cardIssues.some(
                      (i) => i.severity === "warning"
                    );

                    const isSelectedCard =
                      !isPlaceholder && selectedCourseCode === course.code;
                    const isCoreqCard = !isPlaceholder && coreqSet.has(course.code);
                    const isAntireqCard =
                      !isPlaceholder && antireqSet.has(course.code);
                    const isPrereqCard =
                      !isPlaceholder && !isCoreqCard && prereqSet.has(course.code);
                    const isUnlockCard =
                      !isPlaceholder && unlockSet.has(course.code);
                    const isDimmed =
                      selectedCourseCode !== null &&
                      !isSelectedCard &&
                      !isPrereqCard &&
                      !isCoreqCard &&
                      !isAntireqCard &&
                      !isUnlockCard;

                    let cardHighlightClass = "";
                    if (isSelectedCard) {
                      cardHighlightClass =
                        "border-[#094183] bg-white ring-2 ring-[#094183]/30 shadow-sm";
                    } else if (isAntireqCard) {
                      cardHighlightClass =
                        "border-rose-400 bg-rose-50/75 ring-2 ring-rose-300/70";
                    } else if (isCoreqCard) {
                      cardHighlightClass =
                        "border-sky-400 bg-sky-50/70 ring-2 ring-sky-300/70";
                    } else if (isPrereqCard) {
                      cardHighlightClass =
                        "border-violet-400 bg-violet-50/70 ring-2 ring-violet-300/70";
                    } else if (isUnlockCard) {
                      cardHighlightClass =
                        "border-emerald-400 bg-emerald-50/70 ring-2 ring-emerald-300/70";
                    } else if (hasCardError) {
                      cardHighlightClass =
                        "border-rose-300 bg-rose-50/50 hover:border-rose-400";
                    } else if (hasCardWarning) {
                      cardHighlightClass =
                        "border-amber-300 bg-amber-50/40 hover:border-amber-400";
                    } else if (isPlaceholder) {
                      cardHighlightClass =
                        "border-dashed border-slate-300 bg-slate-50/70 hover:border-[#094183]/50 hover:bg-white";
                    } else {
                      cardHighlightClass =
                        "border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white";
                    }

                    return (
                      <div
                        key={itemKey}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          e.dataTransfer.setData(
                            "application/x-unimelb-planned",
                            itemKey
                          );
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isPlaceholder) {
                            onToggleSelectCourse(course.code);
                          }
                        }}
                        title={
                          isPlaceholder
                            ? "Drag to move semester, or click Replace to choose a concrete course"
                            : "Drag to move semester, or click to highlight prerequisite chain"
                        }
                        className={`cursor-grab rounded-lg border p-3 transition-all active:cursor-grabbing ${cardHighlightClass} ${
                          isDimmed ? "opacity-45 hover:opacity-85" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                              <span className="font-mono text-xs font-bold text-slate-900">
                                {course.code}
                              </span>
                              {course.isCore && (
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-300/70">
                                  {t.coreBadge}
                                </span>
                              )}
                              {isPlaceholder && (
                                <span className="rounded border border-dashed border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                  {t.slotBadge}
                                </span>
                              )}
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  course.category === "Science"
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-teal-100 text-teal-800"
                                }`}
                              >
                                {course.category}
                              </span>
                              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                                L{course.level}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {course.credits} pts
                              </span>
                              {isSelectedCard && (
                                <span className="rounded-full bg-[#094183] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  {t.selectedBadge}
                                </span>
                              )}
                              {isAntireqCard && (
                                <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  {t.conflictBadge}
                                </span>
                              )}
                              {isCoreqCard && (
                                <span className="rounded-full bg-sky-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  {t.coreqBadge}
                                </span>
                              )}
                              {isPrereqCard && (
                                <span className="rounded-full bg-violet-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  {t.prereqBadge}
                                </span>
                              )}
                              {isUnlockCard && (
                                <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  {t.unlocksBadge}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 truncate text-xs font-medium text-slate-700">
                              {course.name}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            {!isPlaceholder && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenAssessments(itemKey);
                                }}
                                title="Open Assessment Breakdown & Hurdle Calculator"
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                  isTechnicalFail
                                    ? "border-rose-300 bg-rose-100 text-rose-800 hover:bg-rose-200"
                                    : planned.assessments &&
                                        planned.assessments.length > 0
                                      ? "border-[#094183]/30 bg-[#094183]/10 text-[#094183] hover:bg-[#094183]/20"
                                      : "border-slate-200 bg-white text-slate-600 hover:border-[#094183]/40 hover:text-[#094183]"
                                }`}
                              >
                                <Calculator className="h-3 w-3" />
                                {planned.assessments &&
                                planned.assessments.length > 0
                                  ? `${gradedAssessmentCount}/${planned.assessments.length}`
                                  : t.hurdleBtn}
                              </button>
                            )}
                            {isPlaceholder && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenReplacePlaceholder(itemKey);
                                }}
                                title={t.replaceBtn}
                                className="inline-flex items-center gap-1 rounded-md border border-[#094183]/25 bg-[#094183]/5 px-2 py-1 text-[11px] font-semibold text-[#094183] transition-colors hover:bg-[#094183]/15"
                              >
                                <ArrowRightLeft className="h-3 w-3" />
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
                              className="rounded-md p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Technical Fail (NH) Alert on Card */}
                        {isTechnicalFail && (
                          <div className="mt-2 flex items-center gap-1.5 rounded-md bg-rose-100 px-2 py-1 text-[11px] font-semibold text-rose-800">
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                            <span>{t.nhCardBanner}</span>
                          </div>
                        )}

                        {/* Course-level validation issues */}
                        {cardIssues.length > 0 && (
                          <div className="mt-2 flex flex-col gap-1">
                            {cardIssues.map((issue) => {
                              const isWaivableRule =
                                issue.ruleId === "PREREQUISITE_MISSING" ||
                                issue.ruleId === "PREREQUISITE_ORDER" ||
                                issue.ruleId === "PREREQUISITE_CREDITS" ||
                                issue.ruleId === "COREQUISITE_MISSING" ||
                                issue.ruleId === "COREQUISITE_ORDER";
                              const singleRelatedCode =
                                issue.relatedCourseCodes?.length === 1
                                  ? issue.relatedCourseCodes[0]
                                  : null;

                              return (
                                <div
                                  key={issue.id}
                                  className={`flex items-start justify-between gap-2 rounded-md px-2 py-1 text-[11px] font-medium ${
                                    issue.severity === "error"
                                      ? "bg-rose-100/80 text-rose-800"
                                      : "bg-amber-100/80 text-amber-900"
                                  }`}
                                >
                                  <div className="flex items-start gap-1.5">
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
                                          onWaiveCourse(singleRelatedCode);
                                        } else {
                                          onWaivePrereqFor(course.code);
                                        }
                                      }}
                                      title={
                                        singleRelatedCode
                                          ? `Mark ${singleRelatedCode} as satisfied (e.g., high school / VCE / credit exemption)`
                                          : `Waive prerequisite check for ${course.code}`
                                      }
                                      className="shrink-0 rounded border border-rose-300 bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 transition-colors hover:bg-white"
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

                        {/* Controls Row: Score, Actual/Expected, Move Semester */}
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2"
                        >
                          <div className="flex items-center gap-1.5">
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
                                  const clamped = Math.max(0, Math.min(100, parsed));
                                  onUpdateScore(itemKey, clamped);
                                }
                              }}
                              className="w-16 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium tabular-nums text-slate-900 focus:border-[#094183] focus:outline-none"
                            />
                            {grade && (
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  grade === "NH" || grade === "N"
                                    ? "bg-rose-600 text-white"
                                    : "bg-slate-200/80 text-slate-700"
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
                              className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                planned.gradeStatus === "actual"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-amber-200 bg-amber-50 text-amber-700"
                              }`}
                              title="Toggle between Official Actual mark and Expected mark"
                            >
                              {planned.gradeStatus === "actual" ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" />
                                  {t.actualStatus}
                                </>
                              ) : (
                                <>
                                  <Sparkles className="h-3 w-3" />
                                  {t.expectedStatus}
                                </>
                              )}
                            </button>
                          </div>

                          <select
                            aria-label={`Move ${course.code} to semester`}
                            value={planned.semesterId}
                            onChange={(e) => onMoveCourse(itemKey, e.target.value)}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 focus:border-[#094183] focus:outline-none"
                          >
                            {visibleSemesters.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
