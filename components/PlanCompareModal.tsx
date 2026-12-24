"use client";

import { useMemo, useState } from "react";
import { X, ArrowLeftRight, GitCompareArrows, Check } from "lucide-react";
import type { Course, DegreePlan } from "@/lib/types";
import { diffDegreePlans } from "@/lib/planDiff";
import { UI_TEXT, type Locale } from "@/lib/i18n";

export interface ComparePlanOption {
  id: string;
  name: string;
  plan: DegreePlan;
  catalog: Course[];
}

interface PlanCompareModalProps {
  locale: Locale;
  plans: ComparePlanOption[];
  initialPlanAId: string;
  initialPlanBId: string;
  getSemesterLabel: (semesterId: string) => string;
  onClose: () => void;
}

function formatWam(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

function formatDelta(value: number | null, digits = 2): string {
  if (value === null) return "—";
  const rounded = Number(value.toFixed(digits));
  if (rounded === 0) return "±0";
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(digits)}`;
}

export function PlanCompareModal({
  locale,
  plans,
  initialPlanAId,
  initialPlanBId,
  getSemesterLabel,
  onClose,
}: PlanCompareModalProps) {
  const t = UI_TEXT[locale];
  const [aId, setAId] = useState(initialPlanAId);
  const [bId, setBId] = useState(initialPlanBId);

  const planA = plans.find((p) => p.id === aId) ?? plans[0];
  const planB = plans.find((p) => p.id === bId) ?? plans[1] ?? plans[0];

  const nameByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of plans) {
      for (const course of option.catalog) {
        if (!map.has(course.code)) map.set(course.code, course.name);
      }
    }
    return map;
  }, [plans]);

  const diff = useMemo(() => {
    if (!planA || !planB) return null;
    return diffDegreePlans(
      { id: planA.id, name: planA.name, plan: planA.plan, catalog: planA.catalog },
      { id: planB.id, name: planB.name, plan: planB.plan, catalog: planB.catalog }
    );
  }, [planA, planB]);

  const label = (code: string) => nameByCode.get(code) ?? code;

  const rows = diff
    ? [
        {
          key: "credits",
          label: t.compareCredits,
          a: `${diff.a.totalCredits}`,
          b: `${diff.b.totalCredits}`,
          delta: formatDelta(diff.creditsDelta, 1),
          tone:
            diff.creditsDelta > 0
              ? "text-emerald-600 dark:text-emerald-400"
              : diff.creditsDelta < 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-stone-400",
        },
        {
          key: "actual",
          label: t.compareActual,
          a: formatWam(diff.a.actualWam),
          b: formatWam(diff.b.actualWam),
          delta: formatDelta(diff.actualWamDelta),
          tone:
            diff.actualWamDelta === null
              ? "text-stone-400"
              : diff.actualWamDelta > 0
                ? "text-emerald-600 dark:text-emerald-400"
                : diff.actualWamDelta < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-stone-400",
        },
        {
          key: "projected",
          label: t.compareProjected,
          a: formatWam(diff.a.projectedWam),
          b: formatWam(diff.b.projectedWam),
          delta: formatDelta(diff.projectedWamDelta),
          tone:
            diff.projectedWamDelta === null
              ? "text-stone-400"
              : diff.projectedWamDelta > 0
                ? "text-emerald-600 dark:text-emerald-400"
                : diff.projectedWamDelta < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-stone-400",
        },
      ]
    : [];

  const selectClass =
    "w-full appearance-none rounded-lg border border-black/[0.08] bg-stone-50/70 px-2.5 py-1.5 text-xs font-medium text-stone-800 focus:border-[#094183]/45 focus:bg-white focus:outline-none dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-stone-100 dark:focus:border-[#60A5FA]/45";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-obsidian-modal=""
        role="dialog"
        aria-modal="true"
        aria-label={t.compareTitle}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-t-3xl border border-black/[0.08] bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[85vh] sm:rounded-2xl dark:border-white/[0.1]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-100 px-5 py-3.5 dark:border-white/[0.08]">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
              <GitCompareArrows className="h-4 w-4 text-[#094183] dark:text-[#7CB4FF]" />
              {t.compareTitle}
            </h2>
            <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
              {t.compareSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === "zh" ? "关闭" : "Close"}
            className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-600 dark:hover:bg-white/[0.08] dark:hover:text-stone-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="flex items-end gap-2">
            <label className="min-w-0 flex-1">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-stone-400">
                {t.comparePlanA}
              </span>
              <select
                value={aId}
                onChange={(e) => setAId(e.target.value)}
                className={selectClass}
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                setAId(bId);
                setBId(aId);
              }}
              title={t.compareSwap}
              aria-label={t.compareSwap}
              className="mb-0.5 rounded-lg border border-black/[0.07] bg-white p-1.5 text-stone-500 transition-colors hover:text-[#094183] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-stone-400 dark:hover:text-[#7CB4FF]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
            <label className="min-w-0 flex-1">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-stone-400">
                {t.comparePlanB}
              </span>
              <select
                value={bId}
                onChange={(e) => setBId(e.target.value)}
                className={selectClass}
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {diff && (
            <>
              <div className="mt-4 overflow-hidden rounded-xl border border-black/[0.06] dark:border-white/[0.08]">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-stone-50/80 text-[10px] uppercase tracking-wider text-stone-400 dark:bg-white/[0.03]">
                      <th className="px-3 py-1.5 text-left font-medium" />
                      <th className="px-2 py-1.5 text-right font-medium">
                        {t.comparePlanA}
                      </th>
                      <th className="px-2 py-1.5 text-right font-medium">
                        {t.comparePlanB}
                      </th>
                      <th className="px-3 py-1.5 text-right font-medium">Δ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr
                        key={row.key}
                        className="border-t border-black/[0.04] dark:border-white/[0.05]"
                      >
                        <td className="px-3 py-2 font-medium text-stone-600 dark:text-stone-300">
                          {row.label}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums text-stone-800 dark:text-stone-100">
                          {row.a}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums text-stone-800 dark:text-stone-100">
                          {row.b}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-semibold tabular-nums ${row.tone}`}
                        >
                          {row.delta}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      key: "onlyA",
                      label: t.compareOnlyA,
                      codes: diff.onlyInA,
                      accent:
                        "text-[#094183] dark:text-[#7CB4FF] border-[#094183]/15 dark:border-[#60A5FA]/20",
                    },
                    {
                      key: "onlyB",
                      label: t.compareOnlyB,
                      codes: diff.onlyInB,
                      accent:
                        "text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-400/25",
                    },
                  ] as const
                ).map((group) => (
                  <div
                    key={group.key}
                    className={`rounded-xl border bg-white/60 p-3 dark:bg-white/[0.02] ${group.accent}`}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wider">
                      {group.label}
                      <span className="ml-1 font-normal opacity-70">
                        {group.codes.length}
                      </span>
                    </p>
                    {group.codes.length === 0 ? (
                      <p className="mt-1.5 text-[11px] text-stone-400">
                        {t.compareNone}
                      </p>
                    ) : (
                      <ul className="mt-1.5 space-y-1">
                        {group.codes.map((code) => (
                          <li key={code} className="flex flex-col">
                            <span className="font-mono text-[11px] font-semibold text-stone-700 dark:text-stone-200">
                              {code}
                            </span>
                            <span className="truncate text-[10.5px] text-stone-500 dark:text-stone-400">
                              {label(code)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-3 rounded-xl border border-black/[0.06] p-3 dark:border-white/[0.08]">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                  <ArrowLeftRight className="h-3 w-3" />
                  {t.compareMoved}
                  <span className="font-normal opacity-70">
                    {diff.movedCourses.length}
                  </span>
                </p>
                {diff.movedCourses.length === 0 ? (
                  <p className="mt-1.5 flex items-center gap-1 text-[11px] text-stone-400">
                    <Check className="h-3 w-3 text-emerald-500" />
                    {t.compareNoMoves}
                  </p>
                ) : (
                  <ul className="mt-1.5 divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                    {diff.movedCourses.map((row) => (
                      <li
                        key={row.courseCode}
                        className="flex flex-wrap items-baseline justify-between gap-x-2 py-1.5"
                      >
                        <span className="font-mono text-[11px] font-semibold text-stone-700 dark:text-stone-200">
                          {row.courseCode}
                        </span>
                        <span className="text-[10.5px] text-stone-500 dark:text-stone-400">
                          {t.compareFrom}{" "}
                          <span className="font-medium text-stone-700 dark:text-stone-300">
                            {getSemesterLabel(row.fromSemesterId)}
                          </span>{" "}
                          → {t.compareTo}{" "}
                          <span className="font-medium text-stone-700 dark:text-stone-300">
                            {getSemesterLabel(row.toSemesterId)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="mt-3 text-[10px] text-stone-400 dark:text-stone-500">
                {t.compareShared}: {diff.sharedCourses.length}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
