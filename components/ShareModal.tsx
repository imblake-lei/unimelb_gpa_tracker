"use client";

import { useEffect, useMemo, useState } from "react";
import {
  X,
  Download,
  Link2,
  Check,
  Copy,
  Image as ImageIcon,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Loader2,
  Share2,
} from "lucide-react";
import type { Course, DegreePlan, SemesterSlot } from "@/lib/types";
import type { WamSummary } from "@/lib/wam";
import type { WamForecastResult } from "@/lib/wamForecast";
import type { Locale } from "@/lib/i18n";
import type { ThemeMode } from "@/lib/theme";
import { buildShareUrl, encodeSharedPlan } from "@/lib/shareLink";
import { renderPlanPosterDataUrl } from "@/lib/posterExport";

interface ShareModalProps {
  locale: Locale;
  initialTheme: ThemeMode;
  planName: string;
  plan: DegreePlan;
  visibleSemesters: SemesterSlot[];
  courseMap: Map<string, Course>;
  summary: WamSummary;
  forecast: WamForecastResult;
  onClose: () => void;
}

const PUBLIC_SITE_URL = "https://imblake-lei.github.io/unimelb_gpa_tracker/";

export function ShareModal({
  locale,
  initialTheme,
  planName,
  plan,
  visibleSemesters,
  courseMap,
  summary,
  forecast,
  onClose,
}: ShareModalProps) {
  const isZh = locale === "zh";
  const [posterTheme, setPosterTheme] = useState<ThemeMode>(initialTheme);
  const [hideScores, setHideScores] = useState<boolean>(false);
  const [posterState, setPosterState] = useState<{
    key: string;
    url: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedImage, setCopiedImage] = useState<boolean>(false);
  const [copyImageUnsupported, setCopyImageUnsupported] =
    useState<boolean>(false);

  const shareUrl = useMemo(() => {
    const token = encodeSharedPlan(planName, plan, { hideScores });
    const base =
      typeof window !== "undefined" &&
      !window.location.hostname.includes("localhost")
        ? `${window.location.origin}${window.location.pathname}`
        : PUBLIC_SITE_URL;
    return buildShareUrl(base, token);
  }, [planName, plan, hideScores]);

  // Keep QR code easy to scan even on small phone screens
  const qrTargetUrl = shareUrl.length <= 900 ? shareUrl : PUBLIC_SITE_URL;
  const renderKey = `${posterTheme}|${hideScores ? "1" : "0"}|${locale}|${shareUrl}`;
  const posterUrl = posterState?.url ?? null;
  const isRendering = posterState?.key !== renderKey;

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

  useEffect(() => {
    let cancelled = false;
    renderPlanPosterDataUrl({
      planName,
      locale,
      theme: posterTheme,
      hideScores,
      plannedCourses: plan.plannedCourses,
      visibleSemesters,
      courseMap,
      summary,
      forecast,
      qrUrl: qrTargetUrl,
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setPosterState({ key: renderKey, url: dataUrl });
        }
      })
      .catch(() => {
        // Keep previous preview on unexpected canvas error
      });
    return () => {
      cancelled = true;
    };
  }, [
    renderKey,
    planName,
    locale,
    posterTheme,
    hideScores,
    plan.plannedCourses,
    visibleSemesters,
    courseMap,
    summary,
    forecast,
    qrTargetUrl,
  ]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Fallback prompt
      window.prompt(
        isZh ? "请复制下方只读分享链接：" : "Copy your read-only share link:",
        shareUrl
      );
    }
  };

  const handleDownloadPoster = () => {
    if (!posterUrl) return;
    const safeName = (planName || "unimelb-plan")
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/gi, "-")
      .replace(/^-|-$/g, "");
    const a = document.createElement("a");
    a.href = posterUrl;
    a.download = `${safeName || "unimelb-plan"}-poster.png`;
    a.click();
  };

  const handleCopyImage = async () => {
    if (!posterUrl) return;
    try {
      if (
        typeof ClipboardItem === "undefined" ||
        !navigator.clipboard?.write
      ) {
        setCopyImageUnsupported(true);
        return;
      }
      const res = await fetch(posterUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
      setCopiedImage(true);
      window.setTimeout(() => setCopiedImage(false), 2200);
    } catch {
      setCopyImageUnsupported(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        data-obsidian-modal=""
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-black/[0.08] bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#094183]/10 text-[#094183] dark:bg-[#60A5FA]/15 dark:text-[#7CB4FF]">
              <Share2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                {isZh ? "分享规划海报与只读链接" : "Share Plan Poster & Link"}
              </h2>
              <p className="text-xs text-stone-500">
                {isZh
                  ? "支持微信/小红书发高清图，或发链接给同学/顾问查看与复制"
                  : "Export a high-res poster or share a read-only link anyone can clone"}
              </p>
            </div>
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

        {/* Controls Strip: Theme + Privacy Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-100 bg-stone-50/70 px-5 py-2.5">
          <div className="inline-flex items-center gap-1 rounded-lg bg-stone-100 p-0.5">
            <button
              type="button"
              onClick={() => setPosterTheme("light")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                posterTheme === "light"
                  ? "bg-white text-[#094183] shadow-2xs"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              <Sun className="h-3 w-3" />
              {isZh ? "暖米白" : "Warm Linen"}
            </button>
            <button
              type="button"
              onClick={() => setPosterTheme("dark")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                posterTheme === "dark"
                  ? "bg-white text-[#094183] shadow-2xs"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              <Moon className="h-3 w-3" />
              {isZh ? "暖黑曜石" : "Obsidian"}
            </button>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={hideScores}
            onClick={() => setHideScores((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              hideScores
                ? "border-[#094183]/30 bg-[#094183]/[0.06] text-[#094183]"
                : "border-stone-200 bg-white text-stone-600 hover:text-stone-900"
            }`}
          >
            {hideScores ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            {hideScores
              ? isZh
                ? "已隐藏分数（仅课表）"
                : "Marks hidden (plan only)"
              : isZh
                ? "包含分数与 WAM"
                : "Include marks & WAM"}
          </button>
        </div>

        {/* Scrollable Body: Poster Preview + Share Link */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Poster Preview Frame */}
          <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-stone-50/80 p-3">
            <div className="relative flex min-h-[260px] items-center justify-center">
              {isRendering && !posterUrl ? (
                <div className="flex flex-col items-center gap-2 text-xs text-stone-400">
                  <Loader2 className="h-5 w-5 animate-spin text-[#094183]" />
                  <span>{isZh ? "正在渲染高清海报..." : "Rendering poster..."}</span>
                </div>
              ) : posterUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={posterUrl}
                  alt={isZh ? "课程规划海报预览" : "Course plan poster preview"}
                  className={`max-h-[420px] w-auto rounded-xl shadow-[0_8px_28px_rgba(28,25,23,0.14)] transition-opacity ${
                    isRendering ? "opacity-60" : "opacity-100"
                  }`}
                />
              ) : null}
            </div>
          </div>

          {/* Poster Actions */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!posterUrl || isRendering}
              onClick={handleDownloadPoster}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#094183] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#073266] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {isZh ? "下载高清海报 (PNG)" : "Download High-Res PNG"}
            </button>
            {!copyImageUnsupported && (
              <button
                type="button"
                disabled={!posterUrl || isRendering}
                onClick={handleCopyImage}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-50"
              >
                {copiedImage ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    {isZh ? "已复制图片" : "Image Copied"}
                  </>
                ) : (
                  <>
                    <ImageIcon className="h-3.5 w-3.5 text-stone-500" />
                    {isZh ? "复制图片" : "Copy Image"}
                  </>
                )}
              </button>
            )}
          </div>

          {/* Read-Only Share Link Section */}
          <div className="mt-5 border-t border-stone-100 pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                <Link2 className="h-3.5 w-3.5 text-[#094183]" />
                {isZh ? "只读分享链接" : "Read-Only Share Link"}
              </span>
              <span className="text-[11px] text-stone-400">
                {isZh
                  ? "对方只能浏览或复制，不会改到你的数据"
                  : "Viewers can inspect or clone without editing yours"}
              </span>
            </div>

            <div className="mt-2 flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                aria-label={isZh ? "只读分享链接" : "Read-only share link"}
                className="min-w-0 flex-1 truncate rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 font-mono text-[11px] text-stone-600 focus:border-[#094183] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    {isZh ? "已复制" : "Copied"}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-stone-500" />
                    {isZh ? "复制链接" : "Copy Link"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
