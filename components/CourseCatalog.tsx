"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Plus, Check, Trash2, X, AlertCircle } from "lucide-react";
import { formatPrerequisiteRule } from "@/lib/prerequisites";
import { VALIDATION_RULES } from "@/lib/validator";
import { UI_TEXT, type Locale } from "@/lib/i18n";
import type {
  Course,
  CourseCategory,
  CourseLevel,
  SemesterSlot,
} from "@/lib/types";

interface CourseCatalogProps {
  isOpen: boolean;
  onClose: () => void;
  locale: Locale;
  catalog: Course[];
  plannedCodes: Set<string>;
  plannedCounts: Map<string, number>;
  totalCredits: number;
  visibleSemesters: SemesterSlot[];
  selectedSemesterId: string;
  onSelectSemester: (semesterId: string) => void;
  onAddCourse: (courseCode: string, semesterId: string) => void;
  onRemoveCourse: (courseCode: string) => void;
  onOpenCustomCourseModal: () => void;
  onDeleteCustomCourse: (courseCode: string) => void;
}

export function CourseCatalog({
  isOpen,
  onClose,
  locale,
  catalog,
  plannedCodes,
  plannedCounts,
  totalCredits,
  visibleSemesters,
  selectedSemesterId,
  onSelectSemester,
  onAddCourse,
  onRemoveCourse,
  onOpenCustomCourseModal,
  onDeleteCustomCourse,
}: CourseCatalogProps) {
  const t = UI_TEXT[locale];
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    "All" | "Core" | CourseCategory | "Slots"
  >("All");
  const [levelFilter, setLevelFilter] = useState<"All" | CourseLevel>("All");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Close drawer on Escape key; autofocus search only on desktop viewports
  useEffect(() => {
    if (!isOpen) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 640px)").matches
    ) {
      searchInputRef.current?.focus();
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const antireqLookup = useMemo(() => {
    const map = new Map<string, Set<string>>();
    const link = (a: string, b: string) => {
      if (a === b) return;
      if (!map.has(a)) map.set(a, new Set());
      map.get(a)!.add(b);
    };
    for (const c of catalog) {
      for (const anti of c.antirequisites ?? []) {
        link(c.code, anti);
        link(anti, c.code);
      }
    }
    return map;
  }, [catalog]);

  const filteredCourses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((course) => {
      if (categoryFilter === "Core") {
        if (!course.isCore) return false;
      } else if (categoryFilter === "Slots") {
        if (!course.isPlaceholder) return false;
      } else if (
        categoryFilter !== "All" &&
        course.category !== categoryFilter
      ) {
        return false;
      }
      if (levelFilter !== "All" && course.level !== levelFilter) {
        return false;
      }
      if (q) {
        return (
          course.code.toLowerCase().includes(q) ||
          course.name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalog, query, categoryFilter, levelFilter]);

  const maxCredits = VALIDATION_RULES.TOTAL_MAX_CREDITS;
  const remainingCredits = Math.max(0, maxCredits - totalCredits);
  const isAtCreditCap = totalCredits >= maxCredits;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-stone-900/35 backdrop-blur-[1px] transition-opacity sm:items-stretch sm:justify-end"
      onClick={onClose}
    >
      <aside
        data-obsidian-modal=""
        onClick={(e) => e.stopPropagation()}
        className="flex h-[90dvh] w-full flex-col rounded-t-3xl border-t border-stone-200 bg-white shadow-2xl sm:h-full sm:max-w-[440px] sm:rounded-none sm:border-l sm:border-t-0"
      >
        {/* Mobile grab handle */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-stone-200" />
        </div>
        {/* Drawer Header */}
        <div className="border-b border-stone-100 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-stone-900">
                {t.courseCatalog}
              </h2>
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-stone-500">
                {filteredCourses.length}/{catalog.length}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                  totalCredits > maxCredits
                    ? "bg-rose-100 text-rose-700"
                    : isAtCreditCap
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-[#094183]/10 text-[#094183]"
                }`}
              >
                {totalCredits}/{maxCredits} {t.ptsUnit}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenCustomCourseModal}
                className="inline-flex items-center gap-1 rounded-lg border border-[#094183]/25 bg-[#094183]/5 px-2.5 py-1.5 text-xs font-semibold text-[#094183] transition-colors hover:bg-[#094183]/15"
              >
                <Plus className="h-3.5 w-3.5" />
                {t.customBtn}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close course catalog"
                className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Target Semester Picker */}
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#094183]/15 bg-[#094183]/[0.04] px-3 py-2">
            <span className="text-xs font-medium text-stone-600">
              {t.addTo}
            </span>
            <select
              aria-label="Target semester for adding courses"
              value={selectedSemesterId}
              onChange={(e) => onSelectSemester(e.target.value)}
              className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-base font-semibold text-[#094183] focus:border-[#094183] focus:outline-none sm:text-xs"
            >
              {visibleSemesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {isAtCreditCap && (
            <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[11px] font-medium text-amber-900">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{t.creditCapReachedBanner}</span>
            </div>
          )}

          {/* Search */}
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-8.5 pr-3 text-base text-stone-900 placeholder:text-xs placeholder:text-stone-400 focus:border-[#094183] focus:outline-none sm:text-xs"
            />
          </div>

          {/* Category & Level Filters (Segmented Controls) */}
          <div className="mt-2.5 flex flex-col gap-1.5">
            <div className="grid grid-cols-5 gap-0.5 rounded-lg bg-stone-100/90 p-0.5">
              {(["All", "Core", "Science", "Breadth", "Slots"] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`rounded-md py-1 text-[11px] font-semibold transition-all ${
                      categoryFilter === cat
                        ? cat === "Core"
                          ? "bg-[#094183] text-white shadow-xs"
                          : "bg-white text-[#094183] shadow-xs"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                  >
                    {cat === "All"
                      ? t.filterAll
                      : cat === "Core"
                        ? t.filterCore
                        : cat === "Slots"
                          ? t.filterSlots
                          : cat}
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-4 gap-0.5 rounded-lg bg-stone-100/90 p-0.5">
              {(["All", 1, 2, 3] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={`rounded-md py-1 text-[11px] font-semibold transition-all ${
                    levelFilter === lvl
                      ? "bg-white text-stone-900 shadow-xs"
                      : "text-stone-500 hover:text-stone-800"
                  }`}
                >
                  {lvl === "All" ? t.filterAll : `L${lvl}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Scrollable Course List */}
        <div className="flex-1 divide-y divide-stone-100 overflow-y-auto px-3 py-2">
          {filteredCourses.length === 0 ? (
            <div className="py-12 text-center text-xs text-stone-400">
              {t.noMatchingCourses}
            </div>
          ) : (
            filteredCourses.map((course) => {
              const isPlaceholder = Boolean(course.isPlaceholder);
              const addedCount = plannedCounts.get(course.code) ?? 0;
              const isAdded = !isPlaceholder && plannedCodes.has(course.code);
              const prereqSummary = formatPrerequisiteRule(
                course.prerequisites
              );
              const antireqCodes = Array.from(
                antireqLookup.get(course.code) ?? []
              );
              const conflictingPlanned = !isAdded
                ? antireqCodes.filter((code) => plannedCodes.has(code))
                : [];

              return (
                <div
                  key={course.code}
                  className="flex items-start justify-between gap-2.5 rounded-xl p-2.5 transition-colors hover:bg-stone-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-stone-900">
                        {course.code}
                      </span>
                      {course.isCore && (
                        <span className="rounded bg-[#094183] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {t.coreBadge}
                        </span>
                      )}
                      {isPlaceholder && (
                        <span className="rounded border border-dashed border-stone-300 bg-stone-50 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600">
                          {t.repeatableSlot}
                        </span>
                      )}
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          course.category === "Science"
                            ? "bg-blue-100/85 text-[#094183]"
                            : "bg-stone-100 text-stone-600"
                        }`}
                      >
                        {course.category}
                      </span>
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600">
                        L{course.level}
                      </span>
                      {course.isPassFail && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200/80">
                          Pass/Fail
                        </span>
                      )}
                      {course.isCustom && (
                        <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                          {t.customBadge}
                        </span>
                      )}
                      {conflictingPlanned.length > 0 && (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          {t.conflictsWith} {conflictingPlanned.join(", ")}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-stone-800">
                      {course.name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-stone-400">
                      <span>
                        {t.termsLabel} {course.semesters.join(", ")}
                      </span>
                      {prereqSummary && (
                        <span className="text-stone-500">
                          {t.prereqLabel} {prereqSummary}
                        </span>
                      )}
                      {course.corequisites && course.corequisites.length > 0 && (
                        <span className="text-sky-600">
                          {t.coreqLabel} {course.corequisites.join(", ")}
                        </span>
                      )}
                      {antireqCodes.length > 0 && (
                        <span className="text-rose-500">
                          {t.excludesLabel} {antireqCodes.join(", ")}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-0.5 flex shrink-0 items-center gap-1">
                    {course.isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomCourse(course.code)}
                        title="Delete custom course"
                        className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {isAdded ? (
                      <div className="flex items-center gap-1">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1.5 text-xs font-semibold text-emerald-700">
                          <Check className="h-3.5 w-3.5" />
                          {t.addedBtn}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveCourse(course.code)}
                          title={`${t.undoRemoveBtn} ${course.code}`}
                          className="inline-flex items-center gap-0.5 rounded-lg border border-rose-200 bg-rose-50/70 px-2 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                        >
                          <X className="h-3.5 w-3.5" />
                          {t.undoRemoveBtn}
                        </button>
                      </div>
                    ) : (() => {
                      const wouldExceedCap =
                        totalCredits + course.credits > maxCredits;
                      return (
                        <button
                          type="button"
                          disabled={wouldExceedCap}
                          onClick={() =>
                            onAddCourse(course.code, selectedSemesterId)
                          }
                          title={
                            wouldExceedCap
                              ? t.creditCapExceedNotice
                              : undefined
                          }
                          className={`flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                            wouldExceedCap
                              ? "cursor-not-allowed bg-stone-100 text-stone-400"
                              : "bg-[#094183] text-white hover:bg-[#073266]"
                          }`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {wouldExceedCap && remainingCredits > 0
                            ? t.creditCapExceedsBtn
                            : isPlaceholder && addedCount > 0
                              ? `${t.addBtn} (${addedCount})`
                              : t.addBtn}
                        </button>
                      );
                    })()}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between border-t border-stone-100 bg-stone-50/70 px-5 py-3">
          <span className="text-[11px] text-stone-400">
            {locale === "zh"
              ? "可连续添加多门课，选完点完成关闭"
              : "Add multiple subjects, then close when done"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-stone-800"
          >
            {t.doneBtn}
          </button>
        </div>
      </aside>
    </div>
  );
}
