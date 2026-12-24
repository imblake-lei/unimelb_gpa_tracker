"use client";

import { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import {
  calculateAssessmentSummary,
  computeAssessmentPercent,
  findFinalExamItem,
  getCourseAssessmentMeta,
  getDefaultAssessmentsForCourse,
  getHandbookAssessmentUrl,
  parseHandbookAssessmentText,
  resolveSyncedAssessmentScore,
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
  const isZh = locale === "zh";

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
  const [items, setItems] = useState<AssessmentItem[]>(() =>
    initialAssessments && initialAssessments.length > 0
      ? initialAssessments.map((item) => ({ ...item }))
      : getDefaultAssessmentsForCourse(course.code)
  );
  const [finalMarkOverride, setFinalMarkOverride] = useState<number | null>(
    () => {
      if (
        initialCourseScore === null ||
        initialCourseScore === undefined ||
        Number.isNaN(initialCourseScore)
      ) {
        return null;
      }
      const seedItems =
        initialAssessments && initialAssessments.length > 0
          ? initialAssessments
          : getDefaultAssessmentsForCourse(course.code);
      const seedExam = findFinalExamItem(seedItems);
      if (!seedExam || seedExam.score === null) {
        return initialCourseScore;
      }
      return null;
    }
  );
  const [totalDraft, setTotalDraft] = useState<string | null>(null);
  const [autoFilledExamId, setAutoFilledExamId] = useState<string | null>(null);
  const [syncToWam, setSyncToWam] = useState(true);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [rawDrafts, setRawDrafts] = useState<Record<string, string>>({});
  const [maxDrafts, setMaxDrafts] = useState<Record<string, string>>({});

  const summary = useMemo(() => calculateAssessmentSummary(items), [items]);
  const finalExamItem = useMemo(() => findFinalExamItem(items), [items]);
  const reverseResult = useMemo(
    () =>
      finalMarkOverride !== null
        ? solveFinalExamFromTotal(items, finalMarkOverride)
        : null,
    [items, finalMarkOverride]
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
    setFinalMarkOverride(null);
    setTotalDraft(null);
    setAutoFilledExamId(null);
  };

  const handleParsePaste = () => {
    const parsed = parseHandbookAssessmentText(pasteText);
    if (parsed.length === 0) {
      setPasteError(
        isZh
          ? "未识别到权重百分比（%）。请粘贴包含类似「Assignment 1 (20%)」或「Final Exam 50% (Hurdle)」的文本。"
          : "No assessment weights (%) found. Try lines like 'Assignment 1 (20%)' or 'Final Exam 50% (Hurdle)'."
      );
      return;
    }
    setItems(parsed);
    setRawDrafts({});
    setMaxDrafts({});
    setFinalMarkOverride(null);
    setTotalDraft(null);
    setAutoFilledExamId(null);
    setPasteError(null);
    setShowPasteBox(false);
    setPasteText("");
  };

  const handleSubjectTotalChange = (raw: string) => {
    setTotalDraft(raw);
    if (raw.trim() === "") {
      setFinalMarkOverride(null);
      if (autoFilledExamId) {
        updateItem(autoFilledExamId, { score: null, rawScore: null });
        setRawDrafts((prev) => {
          if (!(autoFilledExamId in prev)) return prev;
          const next = { ...prev };
          delete next[autoFilledExamId];
          return next;
        });
        setAutoFilledExamId(null);
      }
      return;
    }

    const total = Number(raw);
    if (Number.isNaN(total) || total < 0 || total > 100) return;

    setFinalMarkOverride(total);
    const solved = solveFinalExamFromTotal(items, total);

    // Automatically fill Final Exam row when all non-exam items are graded and the implied score is in 0-100%
    if (solved && solved.mode === "final-exam" && solved.targetItemId) {
      const targetId = solved.targetItemId;
      if (solved.isReachable) {
        const pct = Math.max(0, Math.min(100, solved.impliedPercent));
        const scaledRaw =
          Math.round(((pct / 100) * solved.maxScore) * 100) / 100;
        updateItem(targetId, {
          score: pct,
          rawScore: scaledRaw,
          maxScore: solved.maxScore,
        });
        setAutoFilledExamId(targetId);
      } else {
        updateItem(targetId, { score: null, rawScore: null });
        setAutoFilledExamId(null);
      }
      setRawDrafts((prev) => {
        if (!(targetId in prev)) return prev;
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
    }
  };

  const handleSave = () => {
    let syncedScore: number | null | undefined = undefined;
    if (!course.isPassFail && syncToWam) {
      syncedScore = resolveSyncedAssessmentScore(summary, finalMarkOverride);
    }
    onSave(items, syncedScore);
  };

  const hasCardScoreMismatch =
    !course.isPassFail &&
    initialCourseScore !== null &&
    initialCourseScore !== undefined &&
    summary.finalTotalScore !== null &&
    finalMarkOverride === null &&
    Math.round(summary.finalTotalScore) !== Math.round(initialCourseScore);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-obsidian-modal=""
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-t-3xl border border-black/[0.08] bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-stone-100 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
              <Calculator className="h-4 w-4 text-[#094183]" />
              <span className="font-mono">{course.code}</span>
              <span className="font-normal text-stone-400">·</span>
              <span className="truncate">{course.name}</span>
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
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
              className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* NH Technical Fail Alert */}
          {summary.isTechnicalFail && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <p className="font-bold">{t.nhModalTitle}</p>
                <p className="mt-0.5 text-rose-700">
                  {isZh ? (
                    <>
                      尽管加权总分为{" "}
                      <strong>
                        {summary.finalTotalScore ?? summary.earnedPoints}%
                      </strong>{" "}
                      （≥ 50%），但未达 Hurdle：
                      {summary.failedHurdles
                        .map(
                          (h) =>
                            `${h.name} (${h.score}% < ${h.hurdleThreshold ?? 50}%)`
                        )
                        .join("、")}
                      。按墨大规则同步 WAM 时最高记 <strong>49</strong> 分。
                    </>
                  ) : (
                    <>
                      Even though your weighted total is{" "}
                      <strong>
                        {summary.finalTotalScore ?? summary.earnedPoints}%
                      </strong>{" "}
                      (≥ 50%), failed hurdle(s):{" "}
                      {summary.failedHurdles
                        .map(
                          (h) =>
                            `${h.name} (${h.score}% < ${h.hurdleThreshold ?? 50}%)`
                        )
                        .join(", ")}
                      . Synced WAM mark will be capped at <strong>49</strong>{" "}
                      per UniMelb NH policy.
                    </>
                  )}
                </p>
              </div>
            </div>
          )}

          {hasCardScoreMismatch && (
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2 text-[11px] font-medium text-amber-800">
              {isZh
                ? `提示：卡片上当前总分为 ${Math.round(initialCourseScore!)}，表格加权总分为 ${summary.finalTotalScore?.toFixed(1)}；点击保存后将按表格结果同步。`
                : `Note: Card score is currently ${Math.round(initialCourseScore!)}, while this breakdown totals ${summary.finalTotalScore?.toFixed(1)}. Saving will sync the breakdown score.`}
            </div>
          )}

          {/* Top Live Summary + Reverse Calculator */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3">
              <p className="text-[11px] font-medium text-stone-500">
                {summary.finalTotalScore !== null
                  ? t.finalWeightedScore
                  : t.currentAverage}
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-bold tabular-nums text-stone-900">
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
              <p className="mt-1 text-[10px] text-stone-500 tabular-nums">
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
                      : "border-stone-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-stone-700">
                    {target.label}
                  </span>
                  <span className="text-[10px] text-stone-400">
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
                      <p className="text-[10px] text-stone-500">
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

          {/* Official Handbook Hurdle Summary Note */}
          {courseMeta && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#094183]/20 bg-[#094183]/[0.035] px-3.5 py-2.5 text-xs text-stone-700">
              <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#094183]" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-[#094183]">
                    {t.handbookRuleLabel}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ring-1 ${
                      courseMeta.handbookYear === "2027"
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200/80"
                        : courseMeta.handbookYear === "Archived" ||
                            courseMeta.handbookYear === "Note"
                          ? "bg-stone-100 text-stone-600 ring-stone-200/80"
                          : "bg-amber-50 text-amber-800 ring-amber-200/80"
                    }`}
                  >
                    {courseMeta.handbookYear === "2027"
                      ? locale === "zh"
                        ? "2027 官网已核对"
                        : "2027 Verified"
                      : courseMeta.handbookYear === "2026" ||
                          courseMeta.handbookYear === "2025"
                        ? locale === "zh"
                          ? `${courseMeta.handbookYear} 已核对`
                          : `${courseMeta.handbookYear} Verified`
                        : courseMeta.handbookYear}
                  </span>
                  {courseMeta.isPassFail && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      {t.passFailBadge}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-stone-600">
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
              <p className="text-xs font-semibold text-stone-800">
                {t.pasteTitle}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">{t.pasteHint}</p>
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  setPasteError(null);
                }}
                placeholder={"Assignment 1 (15%)\nAssignment 2 (20%)\nMid-semester Test (15%)\nFinal Exam (50%, Hurdle)"}
                className="mt-2 w-full rounded-lg border border-stone-200 bg-white p-2.5 text-xs text-stone-800 placeholder:text-stone-400 focus:border-[#094183] focus:outline-none"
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
                  className="rounded-md border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-50"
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
          <div className="overflow-x-auto rounded-xl border border-stone-200">
            <div className="min-w-[620px]">
              <div className="grid grid-cols-[minmax(0,1.55fr)_64px_minmax(185px,1.45fr)_138px_28px] gap-2 border-b border-stone-100 bg-stone-50 px-3 py-2 text-[11px] font-semibold text-stone-500">
                <div>{t.colAssessment}</div>
                <div>{t.colWeight}</div>
                <div>{t.colScore}</div>
                <div>{t.colHurdle}</div>
                <div className="text-right"></div>
              </div>

              <div className="divide-y divide-stone-100">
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
                          className="w-full rounded-md border border-stone-200 px-2 py-1 text-xs text-stone-900 focus:border-[#094183] focus:outline-none"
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
                          className="w-full rounded-md border border-stone-200 px-2 py-1 text-xs tabular-nums text-stone-900 focus:border-[#094183] focus:outline-none"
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
                            setFinalMarkOverride(null);
                            setTotalDraft(null);
                            if (autoFilledExamId === item.id) {
                              setAutoFilledExamId(null);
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
                                : "border-stone-200 text-stone-900 focus:border-[#094183]"
                          }`}
                        />
                        <span className="text-xs font-medium text-stone-400">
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
                          className="w-15 rounded-md border border-stone-200 bg-stone-50/60 px-2 py-1 text-xs tabular-nums text-stone-700 focus:border-[#094183] focus:bg-white focus:outline-none"
                        />
                        {item.score !== null && (
                          <span
                            className={`ml-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                              hurdleFailed
                                ? "bg-rose-100 text-rose-700"
                                : autoFilledExamId === item.id
                                  ? "bg-violet-100 text-violet-700"
                                  : "bg-stone-100 text-stone-600"
                            }`}
                          >
                            {autoFilledExamId === item.id
                              ? `${t.autoFilledBadge} ${Number(item.score.toFixed(1))}%`
                              : `${Number(item.score.toFixed(1))}%`}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <label className="flex cursor-pointer items-center gap-1 text-[11px] text-stone-600">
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
                            className="h-3.5 w-3.5 rounded border-stone-300 accent-[#094183]"
                          />
                          <span>Hurdle</span>
                        </label>
                        {item.isHurdle && (
                          <div className="flex items-center gap-0.5 text-[11px] text-stone-500">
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
                              className="w-12 rounded border border-stone-200 px-1 py-0.5 text-[11px] tabular-nums text-stone-800 focus:border-[#094183] focus:outline-none"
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
                          className="rounded p-1 text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Inline Editable Subject Total Row (right below Final Exam) */}
              {(() => {
                const computedTotal = summary.finalTotalScore;
                const displayTotalValue =
                  totalDraft !== null
                    ? totalDraft
                    : finalMarkOverride !== null
                      ? String(finalMarkOverride)
                      : computedTotal !== null
                        ? String(computedTotal)
                        : "";
                const effectiveTotalNum =
                  finalMarkOverride !== null
                    ? finalMarkOverride
                    : computedTotal;
                const effectiveGrade =
                  summary.grade && finalMarkOverride === null
                    ? summary.grade
                    : effectiveTotalNum !== null
                      ? summary.isTechnicalFail
                        ? "NH"
                        : getUnimelbGrade(effectiveTotalNum)
                      : null;

                return (
                  <div className="grid grid-cols-[minmax(0,1.55fr)_64px_minmax(185px,1.45fr)_138px_28px] items-center gap-2 border-t border-stone-200 bg-[#094183]/[0.035] px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-stone-900">
                        {t.subjectTotalRowLabel}
                      </span>
                      {effectiveGrade && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            effectiveGrade === "NH" || effectiveGrade === "N"
                              ? "bg-rose-600 text-white"
                              : "bg-[#094183] text-white"
                          }`}
                        >
                          {effectiveGrade}
                        </span>
                      )}
                    </div>

                    <div
                      className={`text-xs font-bold tabular-nums ${
                        summary.isWeightValid
                          ? "text-emerald-700"
                          : "text-amber-700"
                      }`}
                    >
                      {summary.totalWeight}%
                    </div>

                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        aria-label={t.subjectTotalRowLabel}
                        placeholder={t.subjectTotalPlaceholder}
                        value={displayTotalValue}
                        onChange={(e) =>
                          handleSubjectTotalChange(e.target.value)
                        }
                        onBlur={() => setTotalDraft(null)}
                        className="w-20 rounded-md border border-[#094183]/35 bg-white px-2 py-1 text-xs font-bold tabular-nums text-[#094183] placeholder:font-normal placeholder:text-stone-400 focus:border-[#094183] focus:outline-none"
                      />
                      <span className="text-xs font-medium text-stone-400">
                        / 100
                      </span>
                    </div>

                    <div className="col-span-2 text-[10px] leading-tight">
                      {reverseResult && !reverseResult.isReachable ? (
                        <span className="font-semibold text-rose-600">
                          {t.outOfRangeHint} ({reverseResult.impliedPercent}%)
                        </span>
                      ) : reverseResult && reverseResult.wouldFailHurdle ? (
                        <span className="font-semibold text-rose-600">
                          {t.belowHurdleHint} ({reverseResult.impliedPercent}% &lt;{" "}
                          {reverseResult.hurdleThreshold}%)
                        </span>
                      ) : reverseResult && reverseResult.mode === "remaining" ? (
                        <span className="font-medium text-violet-700 tabular-nums">
                          {locale === "zh"
                            ? `剩余 ${reverseResult.weight}% 需均分 ${reverseResult.impliedPercent}%`
                            : `Need ${reverseResult.impliedPercent}% on remaining ${reverseResult.weight}%`}
                        </span>
                      ) : finalExamItem ? (
                        <span className="text-stone-400">
                          {locale === "zh"
                            ? "填总分自动补齐 Final"
                            : "Auto-fills Final Exam"}
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })()}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 bg-stone-50/70 px-3 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={addRow}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 transition-colors hover:border-[#094183]/40 hover:text-[#094183]"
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
                        : "border-stone-200 bg-white text-stone-600 hover:border-[#094183]/40 hover:text-[#094183]"
                    }`}
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    {t.pasteFromHandbook}
                  </button>
                  <button
                    type="button"
                    onClick={applyCourseDefault}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-500 transition-colors hover:border-stone-300 hover:text-stone-800"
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 px-5 py-3.5">
          {course.isPassFail ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200/80">
              {t.passFailModalFooterNote}
            </span>
          ) : (
            <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-600">
              <input
                type="checkbox"
                checked={syncToWam}
                onChange={(e) => setSyncToWam(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-stone-300 accent-[#094183]"
              />
              <span>{t.syncToWamLabel}</span>
            </label>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50"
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
