"use client";

import { useMemo, useState } from "react";
import {
  X,
  Plus,
  Trash2,
  Calculator,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  ShieldAlert,
  ExternalLink,
  BookOpen,
  RotateCcw,
  ArrowRightLeft,
} from "lucide-react";
import {
  calculateAssessmentSummary,
  computeAssessmentPercent,
  findFinalExamItem,
  getCourseAssessmentMeta,
  getDefaultAssessmentsForCourse,
  getHandbookAssessmentUrl,
  parseHandbookAssessmentText,
  solveFinalExamFromTotal,
} from "@/lib/assessments";
import { getUnimelbGrade } from "@/lib/wam";
import type { AssessmentItem, Course } from "@/lib/types";
import { UI_TEXT, type Locale } from "@/lib/i18n";

interface AssessmentModalProps {
  locale: Locale;
  course: Course;
  semesterLabel: string;
  initialAssessments?: AssessmentItem[];
  initialCourseScore?: number | null;
  onSave: (
    assessments: AssessmentItem[],
    syncedScore: number | null | undefined
  ) => void;
  onClose: () => void;
}

export function AssessmentModal({
  locale,
  course,
  semesterLabel,
  initialAssessments,
  initialCourseScore,
  onSave,
  onClose,
}: AssessmentModalProps) {
  const t = UI_TEXT[locale];
  const [items, setItems] = useState<AssessmentItem[]>(() =>
    initialAssessments && initialAssessments.length > 0
      ? initialAssessments.map((item) => ({ ...item }))
      : getDefaultAssessmentsForCourse(course.code)
  );
  const [finalMarkInput, setFinalMarkInput] = useState<string>(() => {
    if (
      initialCourseScore === null ||
      initialCourseScore === undefined ||
      Number.isNaN(initialCourseScore)
    ) {
      return "";
    }
    const seedItems =
      initialAssessments && initialAssessments.length > 0
        ? initialAssessments
        : getDefaultAssessmentsForCourse(course.code);
    const seedExam = findFinalExamItem(seedItems);
    // Pre-fill Final Subject Mark when card already has a score and Final Exam isn't individually filled
    if (!seedExam || seedExam.score === null) {
      return String(initialCourseScore);
    }
    return "";
  });
  const [examEstDraft, setExamEstDraft] = useState<string | null>(null);
  const [syncToWam, setSyncToWam] = useState(true);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [rawDrafts, setRawDrafts] = useState<Record<string, string>>({});
  const [maxDrafts, setMaxDrafts] = useState<Record<string, string>>({});

  const summary = useMemo(() => calculateAssessmentSummary(items), [items]);
  const finalExamItem = useMemo(() => findFinalExamItem(items), [items]);
  const parsedFinalMark = useMemo(() => {
    if (finalMarkInput.trim() === "") return null;
    const n = Number(finalMarkInput);
    if (Number.isNaN(n) || n < 0 || n > 100) return null;
    return n;
  }, [finalMarkInput]);
  const reverseResult = useMemo(
    () =>
      parsedFinalMark !== null
        ? solveFinalExamFromTotal(items, parsedFinalMark)
        : null,
    [items, parsedFinalMark]
  );
  const courseMeta = useMemo(
    () => getCourseAssessmentMeta(course.code),
    [course.code]
  );
  const handbookUrl = useMemo(
    () => getHandbookAssessmentUrl(course.code),
    [course.code]
  );

  const updateItem = (
    id: string,
    patch: Partial<Omit<AssessmentItem, "id">>
  ) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const addRow = () => {
    const remaining = Math.max(0, Math.round(100 - summary.totalWeight));
    setItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now().toString(36)}-${prev.length + 1}`,
        name: `Assessment ${prev.length + 1}`,
        weight: remaining > 0 ? remaining : 10,
        score: null,
        isHurdle: false,
      },
    ]);
  };

  const removeRow = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setRawDrafts((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setMaxDrafts((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const applyCourseDefault = () => {
    setItems(getDefaultAssessmentsForCourse(course.code));
    setRawDrafts({});
    setMaxDrafts({});
  };

  const handleParsePaste = () => {
    const parsed = parseHandbookAssessmentText(pasteText);
    if (parsed.length === 0) {
      setPasteError(
        "No assessment weights (%) found. Try lines like 'Assignment 1 (20%)' or 'Final Exam 50% (Hurdle)'."
      );
      return;
    }
    setItems(parsed);
    setRawDrafts({});
    setMaxDrafts({});
    setPasteError(null);
    setShowPasteBox(false);
    setPasteText("");
  };

  const handleFinalMarkChange = (raw: string) => {
    setFinalMarkInput(raw);
    setExamEstDraft(null);
    // When entering a Final Subject Mark to back-calculate Final Exam, clear any manual Final Exam score
    // so the implied Final Exam readout updates cleanly without conflicting with a stale estimate.
    if (raw.trim() !== "" && finalExamItem && finalExamItem.score !== null) {
      updateItem(finalExamItem.id, { score: null, rawScore: null });
      setRawDrafts((prev) => {
        if (!(finalExamItem.id in prev)) return prev;
        const next = { ...prev };
        delete next[finalExamItem.id];
        return next;
      });
    }
  };

  const handleExamEstChange = (raw: string) => {
    setExamEstDraft(raw);
    if (!finalExamItem) return;
    setFinalMarkInput("");
    const effectiveMax =
      finalExamItem.maxScore && finalExamItem.maxScore > 0
        ? finalExamItem.maxScore
        : 100;
    if (raw.trim() === "") {
      updateItem(finalExamItem.id, { score: null, rawScore: null });
      setRawDrafts((prev) => {
        if (!(finalExamItem.id in prev)) return prev;
        const next = { ...prev };
        delete next[finalExamItem.id];
        return next;
      });
      return;
    }
    const pct = Number(raw);
    if (!Number.isNaN(pct) && pct >= 0 && pct <= 100) {
      const scaledRaw =
        Math.round(((pct / 100) * effectiveMax) * 100) / 100;
      updateItem(finalExamItem.id, {
        score: pct,
        rawScore: scaledRaw,
        maxScore: effectiveMax,
      });
      setRawDrafts((prev) => {
        if (!(finalExamItem.id in prev)) return prev;
        const next = { ...prev };
        delete next[finalExamItem.id];
        return next;
      });
    }
  };

  const handleApplyImpliedToExam = () => {
    if (!finalExamItem || !reverseResult || !reverseResult.isReachable) return;
    const effectiveMax =
      finalExamItem.maxScore && finalExamItem.maxScore > 0
        ? finalExamItem.maxScore
        : 100;
    const pct = Math.max(0, Math.min(100, reverseResult.impliedPercent));
    const scaledRaw = Math.round(((pct / 100) * effectiveMax) * 100) / 100;
    updateItem(finalExamItem.id, {
      score: pct,
      rawScore: scaledRaw,
      maxScore: effectiveMax,
    });
    setFinalMarkInput("");
    setExamEstDraft(null);
    setRawDrafts((prev) => {
      if (!(finalExamItem.id in prev)) return prev;
      const next = { ...prev };
      delete next[finalExamItem.id];
      return next;
    });
  };

  const handleSave = () => {
    let syncedScore: number | null | undefined = undefined;
    if (syncToWam) {
      if (parsedFinalMark !== null) {
        syncedScore = Math.round(parsedFinalMark);
      } else if (summary.liveProjectedScore !== null) {
        syncedScore = Math.round(summary.liveProjectedScore);
      }
    }
    onSave(items, syncedScore);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Calculator className="h-4 w-4 text-[#094183]" />
              <span className="font-mono">{course.code}</span>
              <span className="font-normal text-slate-400">·</span>
              <span className="truncate">{course.name}</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {semesterLabel} · {t.assessmentSubtitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {!course.isPlaceholder && (
              <a
                href={handbookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#094183]/25 bg-[#094183]/5 px-2.5 py-1.5 text-[11px] font-semibold text-[#094183] transition-colors hover:bg-[#094183]/15"
              >
                <ExternalLink className="h-3 w-3" />
                {t.openHandbookBtn}
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* NH Technical Fail Alert */}
          {summary.isTechnicalFail && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="font-bold">{t.nhModalTitle}</p>
                <p className="mt-0.5 text-rose-700">
                  Even though your weighted total is{" "}
                  <strong>{summary.finalTotalScore ?? summary.earnedPoints}%</strong>{" "}
                  (≥ 50%), failed hurdle(s):{" "}
                  {summary.failedHurdles
                    .map(
                      (h) =>
                        `${h.name} (${h.score}% < ${h.hurdleThreshold ?? 50}%)`
                    )
                    .join(", ")}
                  .
                </p>
              </div>
            </div>
          )}

          {/* Top Live Summary + Reverse Calculator */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-[11px] font-medium text-slate-500">
                {summary.finalTotalScore !== null
                  ? t.finalWeightedScore
                  : t.currentAverage}
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-bold tabular-nums text-slate-900">
                  {summary.liveProjectedScore !== null
                    ? `${summary.liveProjectedScore.toFixed(1)}%`
                    : "—"}
                </span>
                {summary.grade && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      summary.grade === "NH" || summary.grade === "N"
                        ? "bg-rose-600 text-white"
                        : "bg-[#094183] text-white"
                    }`}
                  >
                    {summary.grade}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[10px] text-slate-500 tabular-nums">
                {t.lockedIn} <strong>{summary.earnedPoints.toFixed(1)}</strong> /{" "}
                {summary.completedWeight}% {t.gradedSuffix}
              </p>
            </div>

            {summary.targets.map((target) => (
              <div
                key={target.label}
                className={`rounded-xl border p-3 ${
                  target.status === "achieved"
                    ? "border-emerald-200 bg-emerald-50/60"
                    : target.status === "impossible"
                      ? "border-rose-200 bg-rose-50/50"
                      : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700">
                    {target.label}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    ≥ {target.targetTotal}%
                  </span>
                </div>

                <div className="mt-1.5">
                  {target.status === "achieved" ? (
                    <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t.achieved}
                    </span>
                  ) : target.status === "impossible" ? (
                    <span className="inline-flex items-center gap-1 text-sm font-bold text-rose-700">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {t.impossible}
                    </span>
                  ) : (
                    <div>
                      <span className="text-lg font-bold tabular-nums text-[#094183]">
                        {target.effectivePercent?.toFixed(1)}%
                      </span>
                      <p className="text-[10px] text-slate-500">
                        {target.hurdleBinding
                          ? `${t.hurdleFloorPrefix} ${target.requiredPercent?.toFixed(1)}%)`
                          : locale === "en"
                            ? `${t.neededOnRemaining} ${summary.remainingWeight}%`
                            : `${t.neededOnRemaining} ${summary.remainingWeight}% 需考）`}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Bidirectional Final Subject Mark <-> Final Exam Simulator */}
          <div className="rounded-xl border border-slate-200/90 bg-gradient-to-r from-[#094183]/[0.03] via-white to-violet-50/40 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <ArrowRightLeft className="h-3.5 w-3.5 text-[#094183]" />
                {t.twoWaySimTitle}
              </span>
              {parsedFinalMark !== null && (
                <button
                  type="button"
                  onClick={() => setFinalMarkInput("")}
                  className="text-[11px] font-medium text-slate-400 transition-colors hover:text-slate-700"
                >
                  {t.clear}
                </button>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {t.twoWaySimHint}
            </p>

            <div className="mt-2.5 grid grid-cols-1 items-start gap-2.5 sm:grid-cols-[1fr_auto_1fr]">
              {/* Left: Final Subject Mark (Official / Target / Predicted) */}
              <div className="rounded-lg border border-slate-200/90 bg-white px-3 py-2">
                <div className="flex items-center justify-between gap-1.5">
                  <label
                    htmlFor="sim-final-subject-mark"
                    className="text-[11px] font-semibold text-slate-600"
                  >
                    {t.finalSubjectMarkLabel}
                  </label>
                  {(() => {
                    const displayMark =
                      parsedFinalMark !== null
                        ? parsedFinalMark
                        : summary.finalTotalScore;
                    const displayGrade =
                      parsedFinalMark !== null
                        ? getUnimelbGrade(parsedFinalMark)
                        : summary.grade;
                    if (displayMark === null) return null;
                    return (
                      <div className="flex items-center gap-1">
                        {parsedFinalMark === null &&
                          summary.finalTotalScore !== null && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              {t.predictedBadge}
                            </span>
                          )}
                        {displayGrade && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              displayGrade === "NH" || displayGrade === "N"
                                ? "bg-rose-600 text-white"
                                : "bg-[#094183] text-white"
                            }`}
                          >
                            {displayGrade}
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <input
                    id="sim-final-subject-mark"
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    placeholder={
                      summary.finalTotalScore !== null
                        ? String(summary.finalTotalScore)
                        : "e.g. 82"
                    }
                    value={
                      finalMarkInput !== ""
                        ? finalMarkInput
                        : summary.finalTotalScore !== null
                          ? String(summary.finalTotalScore)
                          : ""
                    }
                    onChange={(e) => handleFinalMarkChange(e.target.value)}
                    className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-sm font-bold tabular-nums text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-[#094183] focus:outline-none"
                  />
                  <span className="shrink-0 text-xs font-medium text-slate-400">
                    / 100
                  </span>
                </div>
              </div>

              <div className="hidden h-full items-center justify-center pt-5 text-slate-300 sm:flex">
                <ArrowRightLeft className="h-4 w-4" />
              </div>

              {/* Right: Final Exam (Estimated or Implied from Final Mark) */}
              <div className="rounded-lg border border-slate-200/90 bg-white px-3 py-2">
                <div className="flex items-center justify-between gap-1.5">
                  <label
                    htmlFor="sim-final-exam-est"
                    className="text-[11px] font-semibold text-slate-600"
                  >
                    {finalExamItem
                      ? `${t.finalExamEstLabel}`
                      : t.remainingAvgLabel}
                  </label>
                  {reverseResult && (
                    <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                      {t.impliedBadge}
                    </span>
                  )}
                </div>

                {finalExamItem ? (
                  <>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <input
                        id="sim-final-exam-est"
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        placeholder={
                          reverseResult
                            ? `${reverseResult.impliedPercent}%`
                            : "e.g. 75"
                        }
                        value={
                          examEstDraft !== null
                            ? examEstDraft
                            : finalExamItem.score !== null
                              ? String(Number(finalExamItem.score.toFixed(1)))
                              : ""
                        }
                        onChange={(e) => handleExamEstChange(e.target.value)}
                        onBlur={() => setExamEstDraft(null)}
                        className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-sm font-bold tabular-nums text-[#094183] placeholder:font-semibold placeholder:text-violet-600 focus:border-[#094183] focus:outline-none"
                      />
                      <span className="shrink-0 text-xs font-medium text-slate-400">
                        %
                      </span>
                    </div>

                    {reverseResult && (
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`font-bold tabular-nums ${
                              !reverseResult.isReachable ||
                              reverseResult.wouldFailHurdle
                                ? "text-rose-600"
                                : "text-violet-700"
                            }`}
                          >
                            {reverseResult.mode === "final-exam"
                              ? `${reverseResult.impliedPercent}%`
                              : `${reverseResult.impliedPercent}% (${reverseResult.weight}%)`}
                          </span>
                          {reverseResult.mode === "final-exam" &&
                            reverseResult.maxScore !== 100 &&
                            reverseResult.isReachable && (
                              <span className="tabular-nums text-slate-500">
                                ≈ {reverseResult.impliedRawMark} /{" "}
                                {reverseResult.maxScore}
                              </span>
                            )}
                          {!reverseResult.isReachable ? (
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                              {t.outOfRangeHint}
                            </span>
                          ) : reverseResult.wouldFailHurdle ? (
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                              {t.belowHurdleHint} ({reverseResult.hurdleThreshold}%)
                            </span>
                          ) : null}
                        </div>
                        {reverseResult.mode === "final-exam" &&
                          reverseResult.isReachable && (
                            <button
                              type="button"
                              onClick={handleApplyImpliedToExam}
                              className="rounded border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 transition-colors hover:bg-violet-100"
                            >
                              {t.applyToExamBtn}
                            </button>
                          )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="mt-1.5 flex min-h-[34px] items-center text-xs">
                    {reverseResult ? (
                      <span
                        className={`font-bold tabular-nums ${
                          !reverseResult.isReachable
                            ? "text-rose-600"
                            : "text-violet-700"
                        }`}
                      >
                        {reverseResult.impliedPercent}%{" "}
                        <span className="font-normal text-slate-500">
                          ({reverseResult.weight}%)
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Official Handbook Hurdle Summary Note */}
          {courseMeta && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#094183]/20 bg-[#094183]/[0.035] px-3.5 py-2.5 text-xs text-slate-700">
              <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#094183]" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-[#094183]">
                    {t.handbookRuleLabel}
                  </span>
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200/80">
                    {courseMeta.handbookYear}
                  </span>
                  {courseMeta.isPassFail && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      {t.passFailBadge}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                  {locale === "zh"
                    ? courseMeta.hurdleNoteZh
                    : courseMeta.hurdleNoteEn}
                </p>
              </div>
            </div>
          )}

          {/* Optional Handbook Paste Parser (toggled from table footer) */}
          {showPasteBox && (
            <div className="rounded-xl border border-[#094183]/25 bg-[#094183]/[0.03] p-3">
              <p className="text-xs font-semibold text-slate-800">
                {t.pasteTitle}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">{t.pasteHint}</p>
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  setPasteError(null);
                }}
                placeholder={"Assignment 1 (15%)\nAssignment 2 (20%)\nMid-semester Test (15%)\nFinal Exam (50%, Hurdle)"}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#094183] focus:outline-none"
              />
              {pasteError && (
                <p className="mt-1.5 text-[11px] font-medium text-rose-600">
                  {pasteError}
                </p>
              )}
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPasteBox(false)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  {t.closeBtn}
                </button>
                <button
                  type="button"
                  onClick={handleParsePaste}
                  className="rounded-md bg-[#094183] px-3 py-1 text-xs font-semibold text-white hover:bg-[#073266]"
                >
                  {t.parseAndApply}
                </button>
              </div>
            </div>
          )}

          {/* Weight Validation Warning */}
          {!summary.isWeightValid && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {t.weightWarningPrefix} <strong>{summary.totalWeight}%</strong>{" "}
                {t.weightWarningSuffix}
              </span>
            </div>
          )}

          {/* Editable Assessment Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <div className="min-w-[620px]">
              <div className="grid grid-cols-[minmax(0,1.55fr)_64px_minmax(185px,1.45fr)_138px_28px] gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-500">
                <div>{t.colAssessment}</div>
                <div>{t.colWeight}</div>
                <div>{t.colScore}</div>
                <div>{t.colHurdle}</div>
                <div className="text-right"></div>
              </div>

              <div className="divide-y divide-slate-100">
                {items.map((item) => {
                  const threshold = item.hurdleThreshold ?? 50;
                  const effectiveMax =
                    item.maxScore && item.maxScore > 0 ? item.maxScore : 100;
                  const effectiveRaw =
                    item.rawScore !== undefined ? item.rawScore : item.score;
                  const rawInputVal =
                    rawDrafts[item.id] ??
                    (effectiveRaw !== null && effectiveRaw !== undefined
                      ? String(effectiveRaw)
                      : "");
                  const maxInputVal =
                    maxDrafts[item.id] ?? String(effectiveMax);
                  const isRawOverMax =
                    effectiveRaw !== null &&
                    effectiveRaw !== undefined &&
                    effectiveRaw > effectiveMax;
                  const hurdleFailed =
                    item.isHurdle &&
                    item.score !== null &&
                    item.score < threshold;

                  return (
                    <div
                      key={item.id}
                      className={`grid grid-cols-[minmax(0,1.55fr)_64px_minmax(185px,1.45fr)_138px_28px] items-center gap-2 px-3 py-2 ${
                        hurdleFailed ? "bg-rose-50/60" : "bg-white"
                      }`}
                    >
                      <div>
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) =>
                            updateItem(item.id, { name: e.target.value })
                          }
                          placeholder="Assessment name"
                          className="w-full rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-[#094183] focus:outline-none"
                        />
                      </div>

                      <div>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          value={item.weight}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (!Number.isNaN(val)) {
                              updateItem(item.id, {
                                weight: Math.max(0, Math.min(100, val)),
                              });
                            }
                          }}
                          className="w-full rounded-md border border-slate-200 px-2 py-1 text-xs tabular-nums text-slate-900 focus:border-[#094183] focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          placeholder="TBD"
                          aria-label={`${item.name} earned mark`}
                          value={rawInputVal}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setRawDrafts((prev) => ({
                              ...prev,
                              [item.id]: raw,
                            }));
                            if (finalExamItem && item.id === finalExamItem.id) {
                              setFinalMarkInput("");
                              setExamEstDraft(null);
                            }
                            if (raw.trim() === "") {
                              updateItem(item.id, {
                                rawScore: null,
                                score: null,
                              });
                              return;
                            }
                            const val = Number(raw);
                            if (!Number.isNaN(val) && val >= 0) {
                              updateItem(item.id, {
                                rawScore: val,
                                maxScore: effectiveMax,
                                score: computeAssessmentPercent(
                                  val,
                                  effectiveMax
                                ),
                              });
                            }
                          }}
                          onBlur={() => {
                            setRawDrafts((prev) => {
                              if (!(item.id in prev)) return prev;
                              const next = { ...prev };
                              delete next[item.id];
                              return next;
                            });
                          }}
                          className={`w-16 rounded-md border px-2 py-1 text-xs tabular-nums focus:outline-none ${
                            hurdleFailed
                              ? "border-rose-400 bg-white font-semibold text-rose-700"
                              : isRawOverMax
                                ? "border-amber-400 bg-amber-50/40 text-amber-900"
                                : "border-slate-200 text-slate-900 focus:border-[#094183]"
                          }`}
                        />
                        <span className="text-xs font-medium text-slate-400">
                          /
                        </span>
                        <input
                          type="number"
                          min={0.5}
                          step="any"
                          aria-label={`${item.name} max mark`}
                          title={
                            locale === "zh"
                              ? "卷面满分（例如 20、50、100）"
                              : "Full mark (e.g. 20, 50, 100)"
                          }
                          value={maxInputVal}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setMaxDrafts((prev) => ({
                              ...prev,
                              [item.id]: raw,
                            }));
                            const val = Number(raw);
                            if (!Number.isNaN(val) && val > 0) {
                              updateItem(item.id, {
                                maxScore: val,
                                rawScore: effectiveRaw ?? null,
                                score: computeAssessmentPercent(
                                  effectiveRaw,
                                  val
                                ),
                              });
                            }
                          }}
                          onBlur={() => {
                            const draft = maxDrafts[item.id];
                            if (draft !== undefined) {
                              const val = Number(draft);
                              if (
                                draft.trim() === "" ||
                                Number.isNaN(val) ||
                                val <= 0
                              ) {
                                updateItem(item.id, {
                                  maxScore: 100,
                                  rawScore: effectiveRaw ?? null,
                                  score: computeAssessmentPercent(
                                    effectiveRaw,
                                    100
                                  ),
                                });
                              }
                              setMaxDrafts((prev) => {
                                const next = { ...prev };
                                delete next[item.id];
                                return next;
                              });
                            }
                          }}
                          className="w-15 rounded-md border border-slate-200 bg-slate-50/60 px-2 py-1 text-xs tabular-nums text-slate-700 focus:border-[#094183] focus:bg-white focus:outline-none"
                        />
                        {item.score !== null && (
                          <span
                            className={`ml-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                              hurdleFailed
                                ? "bg-rose-100 text-rose-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {Number(item.score.toFixed(1))}%
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-600">
                          <input
                            type="checkbox"
                            checked={Boolean(item.isHurdle)}
                            onChange={(e) =>
                              updateItem(item.id, {
                                isHurdle: e.target.checked,
                                hurdleThreshold: e.target.checked
                                  ? (item.hurdleThreshold ?? 50)
                                  : undefined,
                              })
                            }
                            className="h-3.5 w-3.5 rounded border-slate-300 accent-[#094183]"
                          />
                          <span>Hurdle</span>
                        </label>
                        {item.isHurdle && (
                          <div className="flex items-center gap-0.5 text-[11px] text-slate-500">
                            <span>≥</span>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={threshold}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (!Number.isNaN(val)) {
                                  updateItem(item.id, {
                                    hurdleThreshold: Math.max(
                                      1,
                                      Math.min(100, val)
                                    ),
                                  });
                                }
                              }}
                              className="w-12 rounded border border-slate-200 px-1 py-0.5 text-[11px] tabular-nums text-slate-800 focus:border-[#094183] focus:outline-none"
                            />
                            <span>%</span>
                          </div>
                        )}
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeRow(item.id)}
                          title="Remove assessment"
                          className="rounded p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-3 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={addRow}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-[#094183]/40 hover:text-[#094183]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t.addAssessment}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPasteBox((v) => !v);
                      setPasteError(null);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      showPasteBox
                        ? "border-[#094183] bg-[#094183] text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-[#094183]/40 hover:text-[#094183]"
                    }`}
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    {t.pasteFromHandbook}
                  </button>
                  <button
                    type="button"
                    onClick={applyCourseDefault}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-800"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {t.resetDefaultBtn}
                  </button>
                </div>
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    summary.isWeightValid
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }`}
                >
                  {t.totalWeightLabel} {summary.totalWeight}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={syncToWam}
              onChange={(e) => setSyncToWam(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 accent-[#094183]"
            />
            <span>{t.syncToWamLabel}</span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50"
            >
              {t.cancelBtn}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#094183] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#073266]"
            >
              {t.saveBreakdown}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
