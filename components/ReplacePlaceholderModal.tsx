"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, X, ArrowRightLeft } from "lucide-react";
import { formatPrerequisiteRule } from "@/lib/prerequisites";
import { VALIDATION_RULES } from "@/lib/validator";
import { UI_TEXT, type Locale } from "@/lib/i18n";
import type { Course } from "@/lib/types";

interface ReplacePlaceholderModalProps {
  locale: Locale;
  placeholderCourse: Course;
  semesterLabel: string;
  catalog: Course[];
  plannedCodes: Set<string>;
  totalCredits: number;
  onReplace: (newCourseCode: string) => void;
  onClose: () => void;
}

export function ReplacePlaceholderModal({
  locale,
  placeholderCourse,
  semesterLabel,
  catalog,
  plannedCodes,
  totalCredits,
  onReplace,
  onClose,
}: ReplacePlaceholderModalProps) {
  const t = UI_TEXT[locale];
  const [query, setQuery] = useState("");
  const [matchSlotOnly, setMatchSlotOnly] = useState(true);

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

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.filter((course) => {
      if (course.isPlaceholder) return false;
      if (plannedCodes.has(course.code)) return false;
      if (matchSlotOnly) {
        if (
          course.category !== placeholderCourse.category ||
          course.level !== placeholderCourse.level
        ) {
          return false;
        }
      }
      if (q) {
        return (
          course.code.toLowerCase().includes(q) ||
          course.name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalog, plannedCodes, matchSlotOnly, placeholderCourse, query]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-obsidian-modal=""
        className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-3xl border border-black/[0.08] bg-white shadow-2xl sm:max-h-[80vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
              <ArrowRightLeft className="h-4 w-4 text-[#094183]" />
              {t.replaceTitle}
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              {locale === "en" ? (
                <>
                  {t.replaceSwap}{" "}
                  <span className="font-semibold text-stone-700">
                    {placeholderCourse.name}
                  </span>{" "}
                  {t.replaceIn}{" "}
                  <span className="font-semibold text-stone-700">
                    {semesterLabel}
                  </span>{" "}
                  {t.replaceWith}
                </>
              ) : (
                <>
                  {t.replaceSwap}{" "}
                  <span className="font-semibold text-stone-700">
                    {semesterLabel}
                  </span>{" "}
                  {t.replaceIn}{" "}
                  <span className="font-semibold text-stone-700">
                    {placeholderCourse.name}
                  </span>{" "}
                  {t.replaceWith}
                </>
              )}
            </p>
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

        <div className="border-b border-stone-100 px-5 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.replaceSearchPlaceholder}
              autoFocus
              className="w-full rounded-lg border border-stone-200 bg-white py-2 pl-8 pr-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-[#094183] focus:outline-none"
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setMatchSlotOnly(true)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  matchSlotOnly
                    ? "bg-[#094183] text-white"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                }`}
              >
                {t.matchingPrefix} L{placeholderCourse.level}{" "}
                {placeholderCourse.category}
              </button>
              <button
                type="button"
                onClick={() => setMatchSlotOnly(false)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  !matchSlotOnly
                    ? "bg-[#094183] text-white"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                }`}
              >
                {t.allAvailableCourses}
              </button>
            </div>
            <span className="text-[11px] text-stone-400">
              {candidates.length} {t.availableSuffix}
            </span>
          </div>
        </div>

        <div className="flex-1 divide-y divide-stone-100 overflow-y-auto p-2">
          {candidates.length === 0 ? (
            <div className="py-10 text-center text-xs text-stone-400">
              {t.noUnplannedMatches}
              {matchSlotOnly && (
                <button
                  type="button"
                  onClick={() => setMatchSlotOnly(false)}
                  className="ml-1.5 font-semibold text-[#094183] underline"
                >
                  {t.showAllCourses}
                </button>
              )}
            </div>
          ) : (
            candidates.map((course) => {
              const prereqText = formatPrerequisiteRule(course.prerequisites);
              const wouldExceedCap =
                totalCredits - placeholderCourse.credits + course.credits >
                VALIDATION_RULES.TOTAL_MAX_CREDITS;
              return (
                <button
                  key={course.code}
                  type="button"
                  disabled={wouldExceedCap}
                  onClick={() => onReplace(course.code)}
                  title={wouldExceedCap ? t.creditCapExceedNotice : undefined}
                  className={`flex w-full items-start justify-between gap-3 rounded-lg p-2.5 text-left transition-colors ${
                    wouldExceedCap
                      ? "cursor-not-allowed opacity-55"
                      : "hover:bg-stone-50"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-stone-900">
                        {course.code}
                      </span>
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
                      <span className="text-[10px] text-stone-400">
                        {course.credits} pts
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-stone-700">
                      {course.name}
                    </p>
                    <div className="mt-0.5 flex flex-wrap gap-2 text-[10px] text-stone-400">
                      <span>Terms: {course.semesters.join(", ")}</span>
                      {prereqText && <span>Prereq: {prereqText}</span>}
                    </div>
                  </div>
                  <span
                    className={`mt-1 shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      wouldExceedCap
                        ? "bg-stone-100 text-stone-400"
                        : "bg-[#094183]/10 text-[#094183]"
                    }`}
                  >
                    {wouldExceedCap ? t.creditCapExceedsBtn : t.selectBtn}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
