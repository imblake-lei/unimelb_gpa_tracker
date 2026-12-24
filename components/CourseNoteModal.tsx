"use client";

import { useEffect, useState } from "react";
import { X, Trash2, StickyNote } from "lucide-react";
import { NOTE_MAX_LENGTH, normalizeNote } from "@/lib/planMeta";
import { UI_TEXT, type Locale } from "@/lib/i18n";

interface CourseNoteModalProps {
  locale: Locale;
  courseCode: string;
  courseName: string;
  initialNote?: string;
  onSave: (note: string | undefined) => void;
  onClose: () => void;
}

/**
 * Quiet note editor for a single planned course.
 * Bottom sheet on phones, compact centered dialog on desktop.
 */
export function CourseNoteModal({
  locale,
  courseCode,
  courseName,
  initialNote,
  onSave,
  onClose,
}: CourseNoteModalProps) {
  const t = UI_TEXT[locale];
  const isZh = locale === "zh";
  const [draft, setDraft] = useState(initialNote ?? "");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const cleaned = normalizeNote(draft);
  const remaining = NOTE_MAX_LENGTH - draft.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-obsidian-modal=""
        role="dialog"
        aria-modal="true"
        aria-label={t.noteModalTitle}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl border border-black/[0.08] bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-2xl dark:border-white/[0.1]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-100 px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-stone-900">
              <StickyNote className="h-3.5 w-3.5 text-amber-500" />
              {t.noteModalTitle}
            </h2>
            <p className="mt-0.5 truncate text-[11px] text-stone-500">
              <span className="font-mono font-semibold text-stone-700">
                {courseCode}
              </span>{" "}
              · {courseName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isZh ? "关闭" : "Close"}
            className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-600 dark:hover:bg-white/[0.08] dark:hover:text-stone-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4">
          <textarea
            autoFocus
            rows={4}
            maxLength={NOTE_MAX_LENGTH}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t.notePlaceholder}
            className="w-full resize-none rounded-xl border border-black/[0.08] bg-stone-50/70 px-3 py-2.5 text-base leading-relaxed text-stone-800 placeholder:text-stone-400 focus:border-[#094183]/45 focus:bg-white focus:outline-none dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-[#60A5FA]/45 sm:text-[13px]"
          />
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-stone-400">
            <span>{t.notePreviewHint}</span>
            <span className="tabular-nums">
              {Math.max(0, remaining)} {t.noteCharCount}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-stone-100 px-5 py-3">
          <button
            type="button"
            onClick={() => onSave(undefined)}
            disabled={!initialNote}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-stone-500 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:text-stone-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
          >
            <Trash2 className="h-3 w-3" />
            {t.noteClear}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 dark:text-stone-400 dark:hover:bg-white/[0.08] dark:hover:text-stone-200"
            >
              {t.cancelBtn}
            </button>
            <button
              type="button"
              onClick={() => onSave(cleaned)}
              className="rounded-lg bg-[#094183] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_1px_2px_rgba(9,65,131,0.2)] transition-colors hover:bg-[#073266] dark:bg-[#1D5BB8] dark:hover:bg-[#2563EB]"
            >
              {t.noteSave}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
