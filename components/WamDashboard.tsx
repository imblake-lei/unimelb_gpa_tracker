"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  RotateCcw,
  Download,
  Upload,
  Languages,
  Search,
  MoreHorizontal,
  Gauge,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Loader2,
  Sun,
  Moon,
  Share2,
} from "lucide-react";
import type { CloudSyncStatus } from "@/lib/cloudSync";
import type { Course, PlannedCourse } from "@/lib/types";
import type {
  UnimelbGradeCode,
  WamPerspective,
  WamSummary,
} from "@/lib/wam";
import {
  WAM_PERSPECTIVES,
  calculatePerspectiveForecastWam,
  calculateTargetWamRequired,
  calculateWamSummaryForPerspective,
  getUnimelbGrade,
} from "@/lib/wam";
import type { WamForecastResult } from "@/lib/wamForecast";
import type { ValidationResult } from "@/lib/validator";
import { UI_TEXT, type Locale } from "@/lib/i18n";
import type { ThemeMode } from "@/lib/theme";
import { BrandMark } from "./BrandMark";
import { AnimatedWamNumber } from "./AnimatedWamNumber";

interface WamDashboardProps {
  locale: Locale;
  onToggleLocale: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  summary: WamSummary;
  forecast: WamForecastResult;
  plannedCourses: PlannedCourse[];
  courseMap: Map<string, Course>;
  onOpenForecastModal: () => void;
  validation: ValidationResult;
  hasPlannedCourses: boolean;
  allowOverload: boolean;
  onToggleAllowOverload: () => void;
  onOpenCatalog: () => void;
  onLoadDemoPlan: () => void;
  onClearPlan: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  cloudEnabled?: boolean;
  cloudUserEmail?: string | null;
  cloudSyncStatus?: CloudSyncStatus;
  onOpenCloudSync?: () => void;
  onOpenShare?: () => void;
}

interface ChartPoint {
  semesterId: string;
  order: number;
  average: number;
  isActual: boolean;
  courseCount: number;
  x: number;
  y: number;
}

const TARGET_TOTAL_CREDITS = 300;
const GRADE_ORDER: UnimelbGradeCode[] = ["H1", "H2A", "H2B", "H3", "P", "N"];

const TARGET_PRESETS: Array<{ value: string; tag: "H2A" | "H1" | "Top" }> = [
  { value: "75", tag: "H2A" },
  { value: "80", tag: "H1" },
  { value: "85", tag: "Top" },
];

function getTargetPresetTag(wam: number): string {
  if (wam >= 85) return "Top";
  if (wam >= 80) return "H1";
  if (wam >= 75) return "H2A";
  if (wam >= 70) return "H2B";
  if (wam >= 65) return "H3";
  return "P";
}

function getGradeBadgeStyle(grade: string | null): string {
  switch (grade) {
    case "H1":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/25";
    case "H2A":
      return "bg-blue-50 text-[#094183] ring-1 ring-blue-200/80 dark:bg-blue-500/15 dark:text-[#7CB4FF] dark:ring-blue-400/25";
    case "H2B":
      return "bg-stone-100 text-stone-700 ring-1 ring-stone-200/80 dark:bg-white/[0.08] dark:text-stone-300 dark:ring-white/[0.1]";
    case "H3":
      return "bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25";
    case "P":
      return "bg-stone-100 text-stone-700 ring-1 ring-stone-200/80 dark:bg-white/[0.08] dark:text-stone-300 dark:ring-white/[0.1]";
    case "N":
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25";
    default:
      return "bg-stone-100 text-stone-500 ring-1 ring-stone-200/80 dark:bg-white/[0.06] dark:text-stone-400 dark:ring-white/[0.08]";
  }
}

function getGradeBarColor(grade: UnimelbGradeCode): string {
  switch (grade) {
    case "H1":
      return "bg-[#094183] dark:bg-[#3B82F6]";
    case "H2A":
      return "bg-blue-500 dark:bg-[#60A5FA]";
    case "H2B":
      return "bg-sky-400 dark:bg-sky-400/80";
    case "H3":
      return "bg-stone-400 dark:bg-stone-500";
    case "P":
      return "bg-stone-300 dark:bg-stone-600";
    case "N":
      return "bg-rose-400 dark:bg-rose-500";
  }
}

function buildSmoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const dx = (p1.x - p0.x) * 0.42;
    d += ` C ${(p0.x + dx).toFixed(1)} ${p0.y.toFixed(1)}, ${(p1.x - dx).toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function WamDashboard({
  locale,
  onToggleLocale,
  theme,
  onToggleTheme,
  summary,
  forecast,
  plannedCourses,
  courseMap,
  onOpenForecastModal,
  validation,
  hasPlannedCourses,
  allowOverload,
  onToggleAllowOverload,
  onOpenCatalog,
  onLoadDemoPlan,
  onClearPlan,
  onExportJson,
  onImportJson,
  cloudEnabled = false,
  cloudUserEmail = null,
  cloudSyncStatus = "idle",
  onOpenCloudSync,
  onOpenShare,
}: WamDashboardProps) {
  const t = UI_TEXT[locale];
  const isZh = locale === "zh";
  const isDark = theme === "dark";
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMobileOverviewExpanded, setIsMobileOverviewExpanded] =
    useState(false);
  const [targetWamInput, setTargetWamInput] = useState<string>("80");
  const [hoveredSemId, setHoveredSemId] = useState<string | null>(null);
  const [perspective, setPerspective] = useState<WamPerspective>("overall");

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  const { credits } = summary;
  const overallProjectedWam = forecast.projectedWam ?? summary.projectedWam;

  // Perspective-aware headline numbers (Overall / Level 2–3 / CS Core)
  const perspectiveView = useMemo(() => {
    if (perspective === "overall") {
      return {
        actualWam: summary.actualWam,
        actualCredits: summary.actualGradedCredits,
        projectedWam: overallProjectedWam,
        projectedCredits: forecast.totalWamCredits,
      };
    }
    const slice = calculateWamSummaryForPerspective(
      plannedCourses,
      courseMap,
      perspective
    );
    const projected = calculatePerspectiveForecastWam(
      forecast.courseForecasts.map((entry) => ({
        courseCode: entry.courseCode,
        credits: entry.credits,
        score: entry.score,
      })),
      courseMap,
      perspective
    );
    return {
      actualWam: slice.actualWam,
      actualCredits: slice.actualGradedCredits,
      projectedWam: projected.projectedWam,
      projectedCredits: projected.credits,
    };
  }, [
    perspective,
    summary.actualWam,
    summary.actualGradedCredits,
    overallProjectedWam,
    forecast.totalWamCredits,
    forecast.courseForecasts,
    plannedCourses,
    courseMap,
  ]);

  const actualWam = perspectiveView.actualWam;
  const actualGradedCredits = perspectiveView.actualCredits;
  const displayedProjectedWam = perspectiveView.projectedWam;
  const actualGrade = getUnimelbGrade(actualWam);
  const projectedGrade = getUnimelbGrade(displayedProjectedWam);

  const parsedTargetWam = Number(targetWamInput);
  const validTargetWam =
    !Number.isNaN(parsedTargetWam) &&
    parsedTargetWam >= 50 &&
    parsedTargetWam <= 100
      ? parsedTargetWam
      : null;

  const targetWamResult = useMemo(() => {
    if (validTargetWam === null) return null;
    return calculateTargetWamRequired(
      summary,
      validTargetWam,
      TARGET_TOTAL_CREDITS
    );
  }, [summary, validTargetWam]);

  // Compute CS Core credits & Grade Band distribution for right-hand visuals
  const { coreCredits, gradeCounts, totalGradedCount, gradeCountMode } =
    useMemo(() => {
      let core = 0;
      const actualCounts = new Map<UnimelbGradeCode, number>();
      const allCounts = new Map<UnimelbGradeCode, number>();
      let actualTotal = 0;
      let allTotal = 0;

      for (const planned of plannedCourses) {
        const course = courseMap.get(planned.courseCode);
        if (!course) continue;
        if (course.isCore) core += course.credits;
        if (course.isPassFail) continue;
        if (
          planned.score !== null &&
          typeof planned.score === "number" &&
          !Number.isNaN(planned.score)
        ) {
          const g = getUnimelbGrade(planned.score);
          if (g) {
            allCounts.set(g, (allCounts.get(g) ?? 0) + 1);
            allTotal += 1;
            if (planned.gradeStatus === "actual") {
              actualCounts.set(g, (actualCounts.get(g) ?? 0) + 1);
              actualTotal += 1;
            }
          }
        }
      }

      const useActual = actualTotal > 0;
      const countsMap = useActual ? actualCounts : allCounts;
      const list = GRADE_ORDER.map((g) => ({
        grade: g,
        count: countsMap.get(g) ?? 0,
      })).filter((entry) => entry.count > 0);

      return {
        coreCredits: core,
        gradeCounts: list,
        totalGradedCount: useActual ? actualTotal : allTotal,
        gradeCountMode: useActual ? ("actual" as const) : ("expected" as const),
      };
    }, [plannedCourses, courseMap]);

  // Build chronological semester WAM trajectory points (Actual solid -> Projected dashed)
  const chartModel = useMemo(() => {
    const semMap = new Map<
      string,
      {
        order: number;
        weightedSum: number;
        credits: number;
        hasActual: boolean;
        courseCount: number;
      }
    >();

    for (const entry of forecast.courseForecasts) {
      const cur = semMap.get(entry.semesterId) ?? {
        order: entry.semesterOrder,
        weightedSum: 0,
        credits: 0,
        hasActual: false,
        courseCount: 0,
      };
      cur.weightedSum += entry.score * entry.credits;
      cur.credits += entry.credits;
      cur.courseCount += 1;
      if (entry.source === "actual") cur.hasActual = true;
      semMap.set(entry.semesterId, cur);
    }

    const rawPoints = Array.from(semMap.entries())
      .map(([semesterId, agg]) => ({
        semesterId,
        order: agg.order,
        average: Math.round((agg.weightedSum / agg.credits) * 10) / 10,
        isActual: agg.hasActual,
        courseCount: agg.courseCount,
      }))
      .sort((a, b) => a.order - b.order);

    const W = 560;
    const H = 132;
    const padL = 22;
    const padR = 54;
    const padT = 22;
    const padB = 24;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;

    if (rawPoints.length === 0) {
      return {
        W,
        H,
        padL,
        padR,
        padT,
        padB,
        points: [] as ChartPoint[],
        actualPath: "",
        actualAreaPath: "",
        projectedPath: "",
        targetY: null as number | null,
      };
    }

    const values = rawPoints.map((p) => p.average);
    if (validTargetWam !== null) values.push(validTargetWam);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    let minY = Math.max(40, Math.floor((rawMin - 5) / 5) * 5);
    let maxY = Math.min(100, Math.ceil((rawMax + 5) / 5) * 5);
    if (maxY - minY < 18) {
      const mid = (maxY + minY) / 2;
      minY = Math.max(40, Math.floor(mid - 9));
      maxY = Math.min(100, Math.ceil(mid + 9));
    }

    const mapY = (val: number) =>
      padT + ((maxY - val) / Math.max(1, maxY - minY)) * innerH;
    const mapX = (idx: number) =>
      rawPoints.length === 1
        ? padL + innerW * 0.5
        : padL + (idx / (rawPoints.length - 1)) * innerW;

    const points: ChartPoint[] = rawPoints.map((p, idx) => ({
      ...p,
      x: mapX(idx),
      y: mapY(p.average),
    }));

    const actualPts = points.filter((p) => p.isActual);
    const futurePts = points.filter((p) => !p.isActual);

    const actualPath = buildSmoothPath(actualPts);
    const actualAreaPath =
      actualPts.length >= 2
        ? `${actualPath} L ${actualPts[actualPts.length - 1].x.toFixed(1)} ${(H - padB).toFixed(1)} L ${actualPts[0].x.toFixed(1)} ${(H - padB).toFixed(1)} Z`
        : "";

    const projectedSegment =
      futurePts.length > 0
        ? actualPts.length > 0
          ? [actualPts[actualPts.length - 1], ...futurePts]
          : futurePts
        : [];
    const projectedPath = buildSmoothPath(projectedSegment);

    const targetY =
      validTargetWam !== null &&
      validTargetWam >= minY &&
      validTargetWam <= maxY
        ? mapY(validTargetWam)
        : null;

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      points,
      actualPath,
      actualAreaPath,
      projectedPath,
      targetY,
    };
  }, [forecast.courseForecasts, validTargetWam]);

  const hoveredPoint = hoveredSemId
    ? chartModel.points.find((p) => p.semesterId === hoveredSemId) ?? null
    : null;

  const hasIssues = validation.errorCount > 0 || validation.warningCount > 0;

  // Apple Storage bar segment percentages (out of max(300, total))
  const barDenominator = Math.max(TARGET_TOTAL_CREDITS, credits.total);
  const nonCoreScienceCredits = Math.max(0, credits.science - coreCredits);
  const corePct = (coreCredits / barDenominator) * 100;
  const sciencePct = (nonCoreScienceCredits / barDenominator) * 100;
  const breadthPct = (credits.breadth / barDenominator) * 100;

  return (
    <header className="border-b border-black/[0.06] bg-white/85 backdrop-blur-md transition-colors duration-200 dark:border-white/[0.07] dark:bg-[#1A1916]/90">
      {/* Layer 1: Single-Row Minimalist Top Bar */}
      <div className="border-b border-black/[0.04] dark:border-white/[0.05]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark className="h-8 w-8 shrink-0 rounded-[8px] shadow-[0_2px_8px_rgba(9,65,131,0.22)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.45)]" />
            <div className="flex min-w-0 items-baseline gap-2.5">
              <h1 className="truncate text-[15px] font-semibold tracking-tight text-stone-900 dark:text-[#F5F3EE] sm:text-base">
                {t.appTitle}
              </h1>
              <span className="hidden text-xs text-stone-400 dark:text-stone-500 xl:inline">
                Computing &amp; Software Systems
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {allowOverload && (
              <button
                type="button"
                onClick={onToggleAllowOverload}
                title={
                  isZh
                    ? "点击关闭 Overload 超修模式"
                    : "Click to disable Overload mode"
                }
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200/80 transition-colors hover:bg-amber-100/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25 dark:hover:bg-amber-500/25"
              >
                <Gauge className="h-3 w-3" />
                <span>{isZh ? "Overload 已开" : "Overload On"}</span>
              </button>
            )}

            {!hasPlannedCourses && (
              <button
                type="button"
                onClick={onLoadDemoPlan}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 hover:text-stone-900 dark:border-white/[0.1] dark:bg-[#24231F] dark:text-stone-200 dark:hover:bg-[#2C2B26]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#094183] dark:text-[#7CB4FF]" />
                {t.loadDemo}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCatalog}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#094183] px-2.5 py-1.5 text-xs font-medium text-white shadow-[0_1px_2px_rgba(9,65,131,0.2)] transition-all hover:bg-[#073266] active:scale-[0.99] dark:bg-[#1D5BB8] dark:shadow-[0_1px_4px_rgba(0,0,0,0.35)] dark:hover:bg-[#2563EB] sm:px-3"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="sm:hidden">{isZh ? "选课" : "Add"}</span>
              <span className="hidden sm:inline">{t.subjectSearch}</span>
              <kbd className="ml-1 hidden rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-white/85 sm:inline">
                ⌘K
              </kbd>
            </button>

            {onOpenShare && (
              <button
                type="button"
                onClick={onOpenShare}
                title={
                  isZh
                    ? "生成规划海报或只读分享链接"
                    : "Export plan poster or read-only share link"
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-2 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-900 dark:border-white/[0.1] dark:bg-[#24231F] dark:text-stone-300 dark:hover:bg-[#2C2B26] dark:hover:text-stone-100 sm:px-2.5"
              >
                <Share2 className="h-3.5 w-3.5 text-stone-400 dark:text-stone-400" />
                <span className="hidden md:inline">
                  {isZh ? "分享" : "Share"}
                </span>
              </button>
            )}

            {cloudEnabled && onOpenCloudSync && (
              <button
                type="button"
                onClick={onOpenCloudSync}
                title={
                  cloudUserEmail
                    ? isZh
                      ? `云同步已开启 (${cloudUserEmail})`
                      : `Cloud sync active (${cloudUserEmail})`
                    : isZh
                      ? "登录账号以跨设备同步课表"
                      : "Sign in to sync across devices"
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors sm:px-2.5 ${
                  cloudUserEmail
                    ? cloudSyncStatus === "error"
                      ? "border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                      : "border-emerald-200/80 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300"
                    : "border-black/[0.08] bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900 dark:border-white/[0.1] dark:bg-[#24231F] dark:text-stone-300 dark:hover:bg-[#2C2B26]"
                }`}
              >
                {cloudUserEmail ? (
                  cloudSyncStatus === "syncing" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#094183] dark:text-[#7CB4FF]" />
                  ) : cloudSyncStatus === "error" ? (
                    <CloudOff className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                  ) : (
                    <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  )
                ) : (
                  <Cloud className="h-3.5 w-3.5 text-stone-400 dark:text-stone-500" />
                )}
                <span className="hidden md:inline">
                  {cloudUserEmail
                    ? cloudSyncStatus === "syncing"
                      ? isZh
                        ? "同步中"
                        : "Syncing"
                      : cloudSyncStatus === "error"
                        ? isZh
                          ? "同步异常"
                          : "Sync error"
                        : isZh
                          ? "已同步"
                          : "Synced"
                    : isZh
                      ? "登录"
                      : "Sign in"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                isDark
                  ? isZh
                    ? "切换到浅色模式"
                    : "Switch to light mode"
                  : isZh
                    ? "切换到暖黑深色模式"
                    : "Switch to Warm Obsidian dark mode"
              }
              title={
                isDark
                  ? isZh
                    ? "浅色模式"
                    : "Light Mode"
                  : isZh
                    ? "暖黑曜石深色模式"
                    : "Warm Obsidian Dark Mode"
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-black/[0.08] bg-white text-stone-500 transition-colors hover:bg-stone-50 hover:text-stone-900 dark:border-white/[0.1] dark:bg-[#24231F] dark:text-stone-300 dark:hover:bg-[#2C2B26] dark:hover:text-amber-300"
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleLocale}
              title="Switch Language / 切换中英文"
              className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] bg-white px-2 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-900 dark:border-white/[0.1] dark:bg-[#24231F] dark:text-stone-300 dark:hover:bg-[#2C2B26] dark:hover:text-stone-100 sm:px-2.5"
            >
              <Languages className="hidden h-3.5 w-3.5 text-stone-400 dark:text-stone-500 sm:inline" />
              {locale === "en" ? "中文" : "EN"}
            </button>

            {/* Minimalist More Menu */}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsMenuOpen((v) => !v)}
                aria-label={isZh ? "更多操作" : "More actions"}
                aria-expanded={isMenuOpen}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                  isMenuOpen
                    ? "border-black/15 bg-stone-100 text-stone-900 dark:border-white/20 dark:bg-white/[0.12] dark:text-stone-100"
                    : "border-black/[0.08] bg-white text-stone-500 hover:bg-stone-50 hover:text-stone-900 dark:border-white/[0.1] dark:bg-[#24231F] dark:text-stone-400 dark:hover:bg-[#2C2B26] dark:hover:text-stone-100"
                }`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {isMenuOpen && (
                <div className="absolute right-0 top-10 z-30 w-56 rounded-xl border border-black/[0.08] bg-white/95 p-1.5 shadow-[0_12px_32px_rgba(28,25,23,0.12)] backdrop-blur-md dark:border-white/[0.1] dark:bg-[#21201C]/95 dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)]">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={allowOverload}
                    onClick={onToggleAllowOverload}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100/80 dark:text-stone-200 dark:hover:bg-white/[0.07]"
                  >
                    <span className="flex items-center gap-2">
                      <Gauge className="h-3.5 w-3.5 text-stone-400 dark:text-stone-500" />
                      {t.allowOverload}
                    </span>
                    <span
                      className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                        allowOverload
                          ? "bg-[#094183] dark:bg-[#3B82F6]"
                          : "bg-stone-300 dark:bg-stone-600"
                      }`}
                    >
                      <span
                        className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                          allowOverload ? "translate-x-3.5" : "translate-x-0.5"
                        }`}
                      />
                    </span>
                  </button>

                  <div className="my-1 h-px bg-black/[0.06] dark:bg-white/[0.07]" />

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onExportJson();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100/80 dark:text-stone-200 dark:hover:bg-white/[0.07]"
                  >
                    <Download className="h-3.5 w-3.5 text-stone-400 dark:text-stone-500" />
                    {t.backup}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100/80 dark:text-stone-200 dark:hover:bg-white/[0.07]"
                  >
                    <Upload className="h-3.5 w-3.5 text-stone-400 dark:text-stone-500" />
                    {t.restore}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onLoadDemoPlan();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100/80 dark:text-stone-200 dark:hover:bg-white/[0.07]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-stone-400 dark:text-stone-500" />
                    {t.loadDemo}
                  </button>

                  <div className="my-1 h-px bg-black/[0.06] dark:bg-white/[0.07]" />

                  <button
                    type="button"
                    disabled={!hasPlannedCourses}
                    onClick={() => {
                      setIsMenuOpen(false);
                      onClearPlan();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent dark:text-rose-400 dark:hover:bg-rose-500/15"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t.clear}
                  </button>
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJson(file);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      </div>

      {/* Layer 2: 2-Column Editorial Overview Bento (Compact & Collapsible on Mobile, Always Full on Desktop) */}
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6 sm:py-4">
        <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-12">
          {/* Left Column (7/12): WAM Hero Numbers + Apple Health Trajectory Curve */}
          <div className="flex flex-col justify-between rounded-2xl border border-black/[0.06] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(28,25,23,0.03),0_4px_12px_rgba(28,25,23,0.015)] transition-colors dark:border-white/[0.07] dark:bg-[#1E1D1A] dark:shadow-[0_2px_12px_rgba(0,0,0,0.28)] sm:px-5 sm:py-4 lg:col-span-7">
            {/* WAM perspective switcher */}
            <div className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <div
                role="tablist"
                aria-label={t.perspectiveLabel}
                className="inline-flex items-center gap-0.5 rounded-lg bg-stone-100/90 p-0.5 dark:bg-white/[0.06]"
              >
                {WAM_PERSPECTIVES.map((option) => {
                  const isActive = perspective === option;
                  const label =
                    option === "overall"
                      ? t.perspectiveOverall
                      : option === "level23"
                        ? t.perspectiveLevel23
                        : t.perspectiveCsCore;
                  const hint =
                    option === "overall"
                      ? t.perspectiveOverallHint
                      : option === "level23"
                        ? t.perspectiveLevel23Hint
                        : t.perspectiveCsCoreHint;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      title={hint}
                      onClick={() => setPerspective(option)}
                      className={`rounded-[7px] px-2 py-1 text-[10.5px] font-medium leading-none transition-all ${
                        isActive
                          ? "bg-white text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.10)] dark:bg-[#37352F] dark:text-stone-100 dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
                          : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <span className="hidden truncate text-[10px] text-stone-400 dark:text-stone-500 md:inline">
                {perspective === "overall"
                  ? t.perspectiveOverallHint
                  : perspective === "level23"
                    ? t.perspectiveLevel23Hint
                    : t.perspectiveCsCoreHint}
              </span>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-3">
              {/* Hero WAM Pair: Actual -> Projected */}
              <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-start sm:gap-7">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                      {t.actualWam}
                    </span>
                    {actualGrade && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${getGradeBadgeStyle(
                          actualGrade
                        )}`}
                      >
                        {actualGrade}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5 sm:gap-2">
                    <AnimatedWamNumber
                      value={actualWam}
                      className="text-[28px] font-semibold leading-none text-stone-900 dark:text-[#F5F3EE] sm:text-[32px]"
                    />
                    <span className="text-[11px] tabular-nums text-stone-400 dark:text-stone-500">
                      {actualGradedCredits} pts
                    </span>
                  </div>
                </div>

                <div className="h-8 w-px bg-black/[0.06] dark:bg-white/[0.08]" />

                <div
                  role={forecast.actualWam !== null ? "button" : undefined}
                  tabIndex={forecast.actualWam !== null ? 0 : undefined}
                  onClick={() => {
                    if (forecast.actualWam !== null) onOpenForecastModal();
                  }}
                  onKeyDown={(e) => {
                    if (
                      forecast.actualWam !== null &&
                      (e.key === "Enter" || e.key === " ")
                    ) {
                      e.preventDefault();
                      onOpenForecastModal();
                    }
                  }}
                  className={`group rounded-xl transition-colors ${
                    forecast.actualWam !== null
                      ? "cursor-pointer -mx-2 -my-1 px-2 py-1 hover:bg-[#094183]/[0.04] active:bg-[#094183]/[0.06] dark:hover:bg-[#60A5FA]/[0.08]"
                      : ""
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[#094183] dark:text-[#7CB4FF]">
                      {t.projectedWam}
                    </span>
                    {forecast.hasModelPredictions &&
                      forecast.deltaFromActual !== null &&
                      Math.abs(forecast.deltaFromActual) >= 0.05 && (
                        <span
                          className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums ${
                            forecast.deltaFromActual > 0
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                          }`}
                        >
                          {forecast.deltaFromActual > 0 ? (
                            <TrendingUp className="h-2.5 w-2.5" />
                          ) : (
                            <TrendingDown className="h-2.5 w-2.5" />
                          )}
                          {forecast.deltaFromActual > 0 ? "+" : ""}
                          {forecast.deltaFromActual.toFixed(1)}
                        </span>
                      )}
                    {projectedGrade && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${getGradeBadgeStyle(
                          projectedGrade
                        )}`}
                      >
                        {projectedGrade}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5 sm:gap-2">
                    <AnimatedWamNumber
                      value={displayedProjectedWam}
                      className="text-[28px] font-semibold leading-none text-[#094183] dark:text-[#7CB4FF] sm:text-[32px]"
                    />
                    {forecast.actualWam !== null && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-stone-400 transition-colors group-hover:text-[#094183] dark:text-stone-500 dark:group-hover:text-[#7CB4FF]">
                        <span className="hidden sm:inline">
                          {forecast.hasModelPredictions &&
                          forecast.rangeLow !== null &&
                          forecast.rangeHigh !== null
                            ? `${forecast.rangeLow.toFixed(1)}–${forecast.rangeHigh.toFixed(1)}`
                            : isZh
                              ? "模型"
                              : "Model"}
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Target WAM Reference Line Switcher (Always shown on desktop; shown when expanded on mobile) */}
              <div
                className={`${
                  isMobileOverviewExpanded ? "flex" : "hidden lg:flex"
                } items-center gap-1.5`}
              >
                <span className="text-[11px] font-medium text-stone-400 dark:text-stone-500">
                  {isZh ? "目标线" : "Target"}
                </span>
                <div className="flex items-center gap-0.5 rounded-lg bg-stone-100/90 p-0.5 dark:bg-white/[0.06]">
                  {TARGET_PRESETS.map(({ value: val, tag }) => {
                    const tagLabel =
                      tag === "H2A"
                        ? t.targetTagH2A
                        : tag === "H1"
                          ? t.targetTagH1
                          : t.targetTagTop;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setTargetWamInput(val)}
                        title={`WAM ${val} · ${tagLabel}`}
                        className={`inline-flex items-baseline gap-1 rounded-md px-2 py-1 text-[11px] font-semibold tabular-nums transition-all sm:px-1.5 sm:py-0.5 sm:text-[10px] ${
                          targetWamInput === val
                            ? "bg-white text-[#094183] shadow-2xs dark:bg-[#2C2B27] dark:text-[#7CB4FF]"
                            : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                        }`}
                      >
                        {val}
                        <span
                          className={`text-[9px] font-medium ${
                            targetWamInput === val
                              ? "text-[#094183]/60 dark:text-[#7CB4FF]/70"
                              : "text-stone-400 dark:text-stone-500"
                          }`}
                        >
                          {tagLabel}
                        </span>
                      </button>
                    );
                  })}
                  <input
                    type="number"
                    inputMode="decimal"
                    min={50}
                    max={100}
                    step={0.5}
                    aria-label="Target graduation WAM"
                    value={targetWamInput}
                    onChange={(e) => setTargetWamInput(e.target.value)}
                    className="w-12 rounded-md border border-black/[0.08] bg-white px-1 py-0.5 text-center text-base font-semibold tabular-nums text-[#094183] focus:border-[#094183] focus:outline-none dark:border-white/[0.1] dark:bg-[#252420] dark:text-[#7CB4FF] dark:focus:border-[#60A5FA] sm:w-10 sm:text-[11px]"
                  />
                </div>
              </div>
            </div>

            {/* Mobile-Only Compact Progress Strip & Expand Toggle */}
            <div className="mt-3 border-t border-black/[0.05] pt-2.5 dark:border-white/[0.06] lg:hidden">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div className="flex h-2 flex-1 gap-[1.5px] overflow-hidden rounded-full bg-stone-100 dark:bg-white/[0.08]">
                    {corePct > 0 && (
                      <div
                        style={{ width: `${corePct}%` }}
                        className="h-full bg-[#094183] transition-all duration-500 ease-out first:rounded-l-full last:rounded-r-full dark:bg-[#3B82F6]"
                      />
                    )}
                    {sciencePct > 0 && (
                      <div
                        style={{ width: `${sciencePct}%` }}
                        className="h-full bg-blue-400 transition-all duration-500 ease-out first:rounded-l-full last:rounded-r-full dark:bg-[#60A5FA]/75"
                      />
                    )}
                    {breadthPct > 0 && (
                      <div
                        style={{ width: `${breadthPct}%` }}
                        className="h-full bg-stone-400/75 transition-all duration-500 ease-out first:rounded-l-full last:rounded-r-full dark:bg-stone-500"
                      />
                    )}
                  </div>
                  <span
                    className={`shrink-0 text-xs font-semibold tabular-nums ${
                      credits.total > TARGET_TOTAL_CREDITS
                        ? "text-rose-600 dark:text-rose-400"
                        : credits.total === TARGET_TOTAL_CREDITS
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-stone-700 dark:text-stone-200"
                    }`}
                  >
                    {credits.total}/{TARGET_TOTAL_CREDITS}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsMobileOverviewExpanded((v) => !v)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-stone-100/90 px-2.5 py-1 text-[11px] font-medium text-stone-600 transition-colors active:bg-stone-200 dark:bg-white/[0.07] dark:text-stone-300 dark:active:bg-white/[0.12]"
                >
                  {isMobileOverviewExpanded
                    ? isZh
                      ? "收起图表"
                      : "Hide charts"
                    : isZh
                      ? "走势与详情"
                      : "Charts & mix"}
                  {isMobileOverviewExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Apple Health / Stripe-Style SVG Semester WAM Trajectory */}
            <div
              className={`mt-3 ${
                isMobileOverviewExpanded ? "block" : "hidden lg:block"
              }`}
            >
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-3 text-stone-400 dark:text-stone-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-3 rounded-full bg-[#094183] dark:bg-[#60A5FA]" />
                    {isZh ? "已出实际分" : "Actual"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-0.5 w-3 border-t border-dashed border-blue-500 dark:border-blue-400" />
                    {isZh ? "后续预测走势" : "Projected"}
                  </span>
                </div>
                {hoveredPoint ? (
                  <span className="font-medium tabular-nums text-stone-700 dark:text-stone-200">
                    {hoveredPoint.semesterId} ·{" "}
                    <strong className="text-[#094183] dark:text-[#7CB4FF]">
                      {hoveredPoint.average.toFixed(1)}
                    </strong>{" "}
                    <span className="text-stone-400 dark:text-stone-500">
                      (
                      {hoveredPoint.isActual
                        ? isZh
                          ? "实际"
                          : "Actual"
                        : isZh
                          ? "预测"
                          : "Est."}
                      · {hoveredPoint.courseCount}
                      {isZh ? "门" : " subj"})
                    </span>
                  </span>
                ) : (
                  <span className="text-stone-400 dark:text-stone-500">
                    {isZh ? "学期 WAM 走势" : "Semester WAM trajectory"}
                  </span>
                )}
              </div>

              {chartModel.points.length > 0 ? (
                <svg
                  viewBox={`0 0 ${chartModel.W} ${chartModel.H}`}
                  className="h-[118px] w-full overflow-visible"
                  role="img"
                  aria-label="Semester WAM trajectory chart"
                >
                  <defs>
                    <linearGradient
                      id="wamActualArea"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor={isDark ? "#60A5FA" : "#094183"}
                        stopOpacity={isDark ? "0.2" : "0.11"}
                      />
                      <stop
                        offset="100%"
                        stopColor={isDark ? "#60A5FA" : "#094183"}
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>

                  {/* Subtle horizontal baseline */}
                  <line
                    x1={chartModel.padL}
                    y1={chartModel.H - chartModel.padB}
                    x2={chartModel.W - chartModel.padR}
                    y2={chartModel.H - chartModel.padB}
                    stroke={
                      isDark ? "rgba(255,250,240,0.08)" : "rgba(28,25,23,0.07)"
                    }
                    strokeWidth="1"
                  />

                  {/* Target WAM Reference Line */}
                  {chartModel.targetY !== null && validTargetWam !== null && (
                    <g>
                      <line
                        x1={chartModel.padL}
                        y1={chartModel.targetY}
                        x2={chartModel.W - chartModel.padR}
                        y2={chartModel.targetY}
                        stroke={isDark ? "#34d399" : "#10b981"}
                        strokeOpacity="0.55"
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={chartModel.W - chartModel.padR + 6}
                        y={chartModel.targetY + 3.5}
                        fontSize="10"
                        fontWeight="600"
                        fill={isDark ? "#34d399" : "#059669"}
                        className="tabular-nums"
                      >
                        {validTargetWam.toFixed(0)}
                        <tspan
                          fontSize="8"
                          fontWeight="500"
                          fillOpacity="0.75"
                          dx="2"
                        >
                          {getTargetPresetTag(validTargetWam)}
                        </tspan>
                      </text>
                    </g>
                  )}

                  {/* Soft Actual Area Fill */}
                  {chartModel.actualAreaPath && (
                    <path
                      d={chartModel.actualAreaPath}
                      fill="url(#wamActualArea)"
                    />
                  )}

                  {/* Projected Dashed Curve */}
                  {chartModel.projectedPath && (
                    <path
                      d={chartModel.projectedPath}
                      fill="none"
                      stroke={isDark ? "#93c5fd" : "#3b82f6"}
                      strokeOpacity="0.65"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Actual Solid Curve */}
                  {chartModel.actualPath && (
                    <path
                      d={chartModel.actualPath}
                      fill="none"
                      stroke={isDark ? "#60A5FA" : "#094183"}
                      strokeWidth="2.25"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Semester Nodes + Value Labels + X-Axis Labels */}
                  {chartModel.points.map((pt) => {
                    const isHovered = hoveredSemId === pt.semesterId;
                    return (
                      <g
                        key={pt.semesterId}
                        onMouseEnter={() => setHoveredSemId(pt.semesterId)}
                        onMouseLeave={() => setHoveredSemId(null)}
                        onClick={() =>
                          setHoveredSemId((prev) =>
                            prev === pt.semesterId ? null : pt.semesterId
                          )
                        }
                        className="cursor-pointer"
                      >
                        {/* Invisible larger hit target */}
                        <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />

                        {/* Value above dot */}
                        <text
                          x={pt.x}
                          y={pt.y - 9}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight={pt.isActual || isHovered ? "600" : "500"}
                          fill={
                            isHovered
                              ? isDark
                                ? "#7CB4FF"
                                : "#094183"
                              : pt.isActual
                                ? isDark
                                  ? "#F5F3EE"
                                  : "#1C1917"
                                : isDark
                                  ? "#A8A29E"
                                  : "#78716C"
                          }
                          className="tabular-nums"
                        >
                          {pt.average.toFixed(1)}
                        </text>

                        {/* Dot */}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isHovered ? 5 : 3.75}
                          fill={
                            pt.isActual
                              ? isDark
                                ? "#60A5FA"
                                : "#094183"
                              : isDark
                                ? "#1E1D1A"
                                : "#ffffff"
                          }
                          stroke={
                            pt.isActual
                              ? isDark
                                ? "#1E1D1A"
                                : "#ffffff"
                              : isDark
                                ? "#93c5fd"
                                : "#3b82f6"
                          }
                          strokeWidth="2"
                        />

                        {/* X-axis semester code */}
                        <text
                          x={pt.x}
                          y={chartModel.H - 6}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight={isHovered ? "600" : "500"}
                          fill={
                            isHovered
                              ? isDark
                                ? "#7CB4FF"
                                : "#094183"
                              : isDark
                                ? "#78716C"
                                : "#A8A29E"
                          }
                        >
                          {pt.semesterId}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              ) : (
                <div className="flex h-[118px] items-center justify-center rounded-xl border border-dashed border-black/[0.07] bg-stone-50/50 text-xs text-stone-400 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-stone-500">
                  {isZh
                    ? "录入课程成绩后，此处自动生成学期 WAM 走势曲线"
                    : "Enter course marks to plot your semester WAM trajectory"}
                </div>
              )}
            </div>
          </div>

          {/* Right Column (5/12): Apple Storage Credit Bar + Grade Distribution + Target Reverse Calc */}
          <div
            className={`${
              isMobileOverviewExpanded ? "flex" : "hidden lg:flex"
            } flex-col justify-between gap-4 rounded-2xl border border-black/[0.06] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(28,25,23,0.03),0_4px_12px_rgba(28,25,23,0.015)] transition-colors dark:border-white/[0.07] dark:bg-[#1E1D1A] dark:shadow-[0_2px_12px_rgba(0,0,0,0.28)] sm:px-5 sm:py-4 lg:col-span-5`}
          >
            {/* Section 1: Apple Storage-Style 300-Credit Segmented Bar */}
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                  {isZh ? "学位学分结构" : "Degree Credit Mix"}
                </span>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    credits.total > TARGET_TOTAL_CREDITS
                      ? "text-rose-600 dark:text-rose-400"
                      : credits.total === TARGET_TOTAL_CREDITS
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-stone-900 dark:text-[#F5F3EE]"
                  }`}
                >
                  {credits.total}
                  <span className="text-xs font-normal text-stone-400 dark:text-stone-500">
                    {" "}
                    / {TARGET_TOTAL_CREDITS} pts
                  </span>
                </span>
              </div>

              <div className="mt-2.5 flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full bg-stone-100 dark:bg-white/[0.08]">
                {corePct > 0 && (
                  <div
                    style={{ width: `${corePct}%` }}
                    title={`CS Core: ${coreCredits} pts`}
                    className="h-full bg-[#094183] transition-all duration-500 ease-out first:rounded-l-full last:rounded-r-full dark:bg-[#3B82F6]"
                  />
                )}
                {sciencePct > 0 && (
                  <div
                    style={{ width: `${sciencePct}%` }}
                    title={`Science: ${nonCoreScienceCredits} pts`}
                    className="h-full bg-blue-400 transition-all duration-500 ease-out first:rounded-l-full last:rounded-r-full dark:bg-[#60A5FA]/75"
                  />
                )}
                {breadthPct > 0 && (
                  <div
                    style={{ width: `${breadthPct}%` }}
                    title={`Breadth: ${credits.breadth} pts`}
                    className="h-full bg-stone-400/75 transition-all duration-500 ease-out first:rounded-l-full last:rounded-r-full dark:bg-stone-500"
                  />
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-y-1 text-[11px] tabular-nums">
                <div className="flex flex-wrap items-center gap-3 text-stone-600 dark:text-stone-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#094183] dark:bg-[#3B82F6]" />
                    Core {coreCredits}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-blue-400 dark:bg-[#60A5FA]/75" />
                    Science {nonCoreScienceCredits}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-stone-400/75 dark:bg-stone-500" />
                    Breadth {credits.breadth}
                  </span>
                </div>
                <span className="text-stone-400 dark:text-stone-500">
                  L1 {credits.level1} · L2 {credits.level2} · L3 {credits.level3}
                </span>
              </div>
            </div>

            <div className="h-px bg-black/[0.05] dark:bg-white/[0.06]" />

            {/* Section 2: Grade Band Distribution Bar (Apple Screen Time style) */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                  {isZh
                    ? gradeCountMode === "actual"
                      ? "已出分成绩分布"
                      : "预期成绩分布"
                    : gradeCountMode === "actual"
                      ? "Actual Grade Distribution"
                      : "Expected Grade Distribution"}
                </span>
                <span className="text-[11px] tabular-nums text-stone-400 dark:text-stone-500">
                  {totalGradedCount > 0
                    ? isZh
                      ? `共 ${totalGradedCount} 门计分课`
                      : `${totalGradedCount} graded`
                    : isZh
                      ? "暂无分数"
                      : "No grades yet"}
                </span>
              </div>

              {totalGradedCount > 0 ? (
                <>
                  <div className="mt-2 flex h-2 w-full gap-[2px] overflow-hidden rounded-full bg-stone-100 dark:bg-white/[0.08]">
                    {gradeCounts.map(({ grade, count }) => (
                      <div
                        key={grade}
                        style={{
                          width: `${(count / totalGradedCount) * 100}%`,
                        }}
                        title={`${grade}: ${count}`}
                        className={`h-full transition-all duration-500 ease-out ${getGradeBarColor(
                          grade
                        )}`}
                      />
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] tabular-nums text-stone-600 dark:text-stone-300">
                    {gradeCounts.map(({ grade, count }) => (
                      <span
                        key={grade}
                        className="inline-flex items-center gap-1.5"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${getGradeBarColor(
                            grade
                          )}`}
                        />
                        <span className="font-semibold text-stone-800 dark:text-stone-100">
                          {grade}
                        </span>
                        <span className="text-stone-400 dark:text-stone-500">
                          {count}
                        </span>
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <div className="mt-2 h-2 w-full rounded-full bg-stone-100 dark:bg-white/[0.08]" />
              )}
            </div>

            <div className="h-px bg-black/[0.05] dark:bg-white/[0.06]" />

            {/* Section 3: Concise Target WAM Reverse Summary */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-stone-500 dark:text-stone-400">
                {isZh
                  ? `冲刺 ${validTargetWam ?? 80} WAM`
                  : `To hit ${validTargetWam ?? 80} WAM`}
              </span>
              {targetWamResult ? (
                targetWamResult.status === "achieved" ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t.goalReached}
                  </span>
                ) : targetWamResult.status === "impossible" ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-700 tabular-nums dark:text-rose-400">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {t.unreachable} ({targetWamResult.requiredAverage?.toFixed(1)})
                  </span>
                ) : (
                  <span className="tabular-nums text-stone-600 dark:text-stone-300">
                    {isZh ? "剩余 " : "Need "}
                    <strong className="font-semibold text-[#094183] dark:text-[#7CB4FF]">
                      {targetWamResult.requiredAverage?.toFixed(1)}
                    </strong>
                    <span className="text-stone-400 dark:text-stone-500">
                      {" "}
                      ({targetWamResult.remainingCredits} pts)
                    </span>
                  </span>
                )
              ) : (
                <span className="text-stone-400 dark:text-stone-500">—</span>
              )}
            </div>
          </div>
        </div>

        {/* Calm UI Validation Strip — ONLY shown when there are actual errors or warnings */}
        {hasPlannedCourses && hasIssues && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-black/[0.05] pt-2.5 dark:border-white/[0.06]">
            {validation.errorCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30">
                <AlertCircle className="h-3 w-3" />
                {validation.errorCount}{" "}
                {validation.errorCount === 1
                  ? t.errorSingular
                  : t.errorPlural}
              </span>
            )}
            {validation.warningCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30">
                <AlertTriangle className="h-3 w-3" />
                {validation.warningCount}{" "}
                {validation.warningCount === 1
                  ? t.warningSingular
                  : t.warningPlural}
              </span>
            )}
            {validation.degreeIssues.map((issue) => (
              <span
                key={issue.id}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                  issue.severity === "error"
                    ? "bg-rose-50/80 text-rose-700 ring-1 ring-rose-200/60 dark:bg-rose-500/12 dark:text-rose-300 dark:ring-rose-500/25"
                    : "bg-amber-50/80 text-amber-800 ring-1 ring-amber-200/60 dark:bg-amber-500/12 dark:text-amber-300 dark:ring-amber-500/25"
                }`}
              >
                {issue.message}
              </span>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
