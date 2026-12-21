"use client";

import { Trash2, CalendarPlus, CheckCircle2, Sparkles } from "lucide-react";
import type { Course, GradeStatus, PlannedCourse, SemesterSlot } from "@/lib/types";
import { getUnimelbGrade } from "@/lib/wam";
import { OPTIONAL_SEMESTERS } from "@/lib/semesters";

interface SemesterBoardProps {
  visibleSemesters: SemesterSlot[];
  enabledOptionalSemesters: string[];
  onToggleOptionalSemester: (semesterId: string) => void;
  plannedCourses: PlannedCourse[];
  courseMap: Map<string, Course>;
  selectedSemesterId: string;
  onSelectSemester: (semesterId: string) => void;
  onRemoveCourse: (courseCode: string) => void;
  onMoveCourse: (courseCode: string, targetSemesterId: string) => void;
  onUpdateScore: (courseCode: string, score: number | null) => void;
  onUpdateGradeStatus: (courseCode: string, status: GradeStatus) => void;
}

export function SemesterBoard({
  visibleSemesters,
  enabledOptionalSemesters,
  onToggleOptionalSemester,
  plannedCourses,
  courseMap,
  selectedSemesterId,
  onSelectSemester,
  onRemoveCourse,
  onMoveCourse,
  onUpdateScore,
  onUpdateGradeStatus,
}: SemesterBoardProps) {
  const enabledSet = new Set(enabledOptionalSemesters);

  return (
    <section className="flex flex-1 flex-col gap-4">
      {/* Toolbar: Optional Summer/Winter Terms */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <CalendarPlus className="h-4 w-4 text-[#094183]" />
          <span>Optional Terms:</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {OPTIONAL_SEMESTERS.map((sem) => {
            const active = enabledSet.has(sem.id);
            return (
              <button
                key={sem.id}
                type="button"
                onClick={() => onToggleOptionalSemester(sem.id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#094183] bg-[#094183] text-white"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100"
                }`}
              >
                {active ? "− " : "+ "}
                {sem.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Semester Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {visibleSemesters.map((semester) => {
          const items = plannedCourses.filter((p) => p.semesterId === semester.id);
          const semCredits = items.reduce(
            (acc, item) => acc + (courseMap.get(item.courseCode)?.credits ?? 0),
            0
          );
          const isSelected = semester.id === selectedSemesterId;

          return (
            <div
              key={semester.id}
              onClick={() => onSelectSemester(semester.id)}
              className={`flex min-h-[220px] cursor-pointer flex-col rounded-xl border bg-white transition-all ${
                isSelected
                  ? "border-[#094183] ring-2 ring-[#094183]/15"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              {/* Semester Header */}
              <div
                className={`flex items-center justify-between rounded-t-xl border-b px-4 py-3 ${
                  isSelected
                    ? "border-[#094183]/20 bg-[#094183]/[0.04]"
                    : "border-slate-100 bg-slate-50/70"
                }`}
              >
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {semester.label}
                  </h2>
                  {isSelected && (
                    <span className="rounded-full bg-[#094183] px-2 py-0.5 text-[10px] font-semibold text-white">
                      Target
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium tabular-nums text-slate-500">
                  {semCredits} / 50 pts
                </span>
              </div>

              {/* Course Cards List */}
              <div className="flex flex-1 flex-col gap-2.5 p-3">
                {items.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                    Click a course from the catalog on the right to add it here
                  </div>
                ) : (
                  items.map((planned) => {
                    const course = courseMap.get(planned.courseCode);
                    if (!course) return null;
                    const grade = getUnimelbGrade(planned.score);

                    return (
                      <div
                        key={planned.courseCode}
                        onClick={(e) => e.stopPropagation()}
                        className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 transition-colors hover:border-slate-300 hover:bg-white"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-slate-900">
                                {course.code}
                              </span>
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
                            </div>
                            <p className="mt-1 truncate text-xs font-medium text-slate-700">
                              {course.name}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveCourse(course.code)}
                            title="Remove course"
                            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Controls Row: Score, Actual/Expected, Move Semester */}
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={1}
                              placeholder="Score"
                              value={planned.score ?? ""}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") {
                                  onUpdateScore(course.code, null);
                                  return;
                                }
                                const parsed = Number(raw);
                                if (!Number.isNaN(parsed)) {
                                  const clamped = Math.max(0, Math.min(100, parsed));
                                  onUpdateScore(course.code, clamped);
                                }
                              }}
                              className="w-16 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium tabular-nums text-slate-900 focus:border-[#094183] focus:outline-none"
                            />
                            {grade && (
                              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                                {grade}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateGradeStatus(
                                  course.code,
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
                                  Actual
                                </>
                              ) : (
                                <>
                                  <Sparkles className="h-3 w-3" />
                                  Expected
                                </>
                              )}
                            </button>
                          </div>

                          <select
                            aria-label={`Move ${course.code} to semester`}
                            value={planned.semesterId}
                            onChange={(e) => onMoveCourse(course.code, e.target.value)}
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
