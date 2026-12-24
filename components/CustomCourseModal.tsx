"use client";

import { useEffect, useState } from "react";
import { X, Plus } from "lucide-react";
import type { Course, CourseCategory, CourseLevel, TermType } from "@/lib/types";
import { UI_TEXT, type Locale } from "@/lib/i18n";

const ALL_TERMS: TermType[] = ["S1", "S2", "Summer", "Winter"];

interface CustomCourseModalProps {
  locale: Locale;
  existingCodes: Set<string>;
  selectedSemesterLabel: string;
  onClose: () => void;
  onCreateCourse: (course: Course, addToCurrentSemester: boolean) => void;
}

export function CustomCourseModal({
  locale,
  existingCodes,
  selectedSemesterLabel,
  onClose,
  onCreateCourse,
}: CustomCourseModalProps) {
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
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [credits, setCredits] = useState("12.5");
  const [category, setCategory] = useState<CourseCategory>("Science");
  const [level, setLevel] = useState<CourseLevel>(1);
  const [semesters, setSemesters] = useState<TermType[]>(["S1", "S2"]);
  const [prereqsText, setPrereqsText] = useState("");
  const [coreqsText, setCoreqsText] = useState("");
  const [antireqsText, setAntireqsText] = useState("");
  const [addToBoard, setAddToBoard] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const toggleTerm = (term: TermType) => {
    setSemesters((prev) =>
      prev.includes(term) ? prev.filter((t) => t !== term) : [...prev, term]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedCode = code.trim().toUpperCase().replace(/\s+/g, "");
    const normalizedName = name.trim();
    const parsedCredits = Number(credits);

    if (!normalizedCode) {
      setError(
        isZh
          ? "请输入课程代码（例如 COMP30099）。"
          : "Please enter a course code (e.g. COMP30099)."
      );
      return;
    }
    if (existingCodes.has(normalizedCode)) {
      setError(
        isZh
          ? `课程代码 ${normalizedCode} 已存在于课程库中。`
          : `Course code ${normalizedCode} already exists in the catalog.`
      );
      return;
    }
    if (!normalizedName) {
      setError(isZh ? "请输入课程名称。" : "Please enter a course title.");
      return;
    }
    if (Number.isNaN(parsedCredits) || parsedCredits <= 0 || parsedCredits > 100) {
      setError(
        isZh
          ? "学分必须为正数（例如 12.5 或 25）。"
          : "Credits must be a positive number (e.g. 12.5 or 25)."
      );
      return;
    }
    if (semesters.length === 0) {
      setError(
        isZh
          ? "请至少选择一个开设学期。"
          : "Please select at least one offered term."
      );
      return;
    }

    const parseCodeList = (raw: string) =>
      Array.from(
        new Set(
          raw
            .split(",")
            .map((s) => s.trim().toUpperCase())
            .filter((s) => s.length > 0 && s !== normalizedCode)
        )
      );

    const prerequisites = parseCodeList(prereqsText);
    const corequisites = parseCodeList(coreqsText);
    const antirequisites = parseCodeList(antireqsText);

    const newCourse: Course = {
      code: normalizedCode,
      name: normalizedName,
      credits: parsedCredits,
      level,
      category,
      semesters,
      prerequisites,
      ...(corequisites.length > 0 ? { corequisites } : {}),
      ...(antirequisites.length > 0 ? { antirequisites } : {}),
      isCustom: true,
    };

    onCreateCourse(newCourse, addToBoard);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-obsidian-modal=""
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-black/[0.08] bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-stone-900">
              {t.customModalTitle}
            </h2>
            <p className="text-xs text-stone-500">{t.customModalSubtitle}</p>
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

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 p-5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                {t.courseCodeLabel}
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setError(null);
                }}
                placeholder="e.g. MUSI10001"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 font-mono text-xs uppercase text-stone-900 focus:border-[#094183] focus:outline-none"
                autoFocus
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                {t.creditsLabel}
              </label>
              <input
                type="number"
                step="0.5"
                min="1"
                max="100"
                value={credits}
                onChange={(e) => {
                  setCredits(e.target.value);
                  setError(null);
                }}
                className="w-full rounded-lg border border-stone-200 px-3 py-2 text-xs tabular-nums text-stone-900 focus:border-[#094183] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              {t.courseNameLabel}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Music Psychology"
              className="w-full rounded-lg border border-stone-200 px-3 py-2 text-xs text-stone-900 focus:border-[#094183] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                {t.categoryLabel}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(["Science", "Breadth"] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                      category === cat
                        ? "border-[#094183] bg-[#094183] text-white"
                        : "border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                {t.levelLabel}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {([1, 2, 3] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevel(lvl)}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                      level === lvl
                        ? "border-stone-800 bg-stone-800 text-white"
                        : "border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100"
                    }`}
                  >
                    L{lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              {t.offeredTermsLabel}
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {ALL_TERMS.map((term) => {
                const active = semesters.includes(term);
                return (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      toggleTerm(term);
                      setError(null);
                    }}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-[#094183] bg-[#094183]/10 text-[#094183]"
                        : "border-stone-200 bg-white text-stone-500 hover:bg-stone-50"
                    }`}
                  >
                    {term}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              {t.dagPrereq}{" "}
              <span className="font-normal text-stone-400">
                {t.prereqsOptional}
              </span>
            </label>
            <input
              type="text"
              value={prereqsText}
              onChange={(e) => setPrereqsText(e.target.value)}
              placeholder="e.g. COMP10002, MAST10007"
              className="w-full rounded-lg border border-stone-200 px-3 py-2 font-mono text-xs uppercase text-stone-900 placeholder:normal-case focus:border-[#094183] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                {t.coreqsLabel}{" "}
                <span className="font-normal text-stone-400">
                  {t.optionalTag}
                </span>
              </label>
              <input
                type="text"
                value={coreqsText}
                onChange={(e) => setCoreqsText(e.target.value)}
                placeholder="e.g. MAST10006"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 font-mono text-xs uppercase text-stone-900 placeholder:normal-case focus:border-[#094183] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                {t.antireqsLabel}{" "}
                <span className="font-normal text-stone-400">
                  {t.excludesTag}
                </span>
              </label>
              <input
                type="text"
                value={antireqsText}
                onChange={(e) => setAntireqsText(e.target.value)}
                placeholder="e.g. COMP20003"
                className="w-full rounded-lg border border-stone-200 px-3 py-2 font-mono text-xs uppercase text-stone-900 placeholder:normal-case focus:border-[#094183] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-700">
            <input
              type="checkbox"
              checked={addToBoard}
              onChange={(e) => setAddToBoard(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-stone-300 accent-[#094183]"
            />
            <span>
              {t.alsoAddTo} <strong>{selectedSemesterLabel}</strong>
            </span>
          </label>

          <div className="mt-1 flex items-center justify-end gap-2 border-t border-stone-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50"
            >
              {t.cancelBtn}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#094183] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#073266]"
            >
              <Plus className="h-3.5 w-3.5" />
              {t.saveCourse}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
