import QRCode from "qrcode";
import type { Course, PlannedCourse, SemesterSlot } from "./types";
import type { WamSummary } from "./wam";
import { getUnimelbGrade } from "./wam";
import type { WamForecastResult } from "./wamForecast";
import type { Locale } from "./i18n";
import type { ThemeMode } from "./theme";

export interface PosterRenderOptions {
  planName: string;
  locale: Locale;
  theme: ThemeMode;
  hideScores: boolean;
  plannedCourses: PlannedCourse[];
  visibleSemesters: SemesterSlot[];
  courseMap: Map<string, Course>;
  summary: WamSummary;
  forecast: WamForecastResult;
  qrUrl: string;
}

interface Palette {
  bg: string;
  card: string;
  cardBorder: string;
  inset: string;
  hairline: string;
  ink: string;
  inkSub: string;
  inkMuted: string;
  brand: string;
  brandSoft: string;
  science: string;
  breadth: string;
  actualBg: string;
  actualInk: string;
  expectedBg: string;
  expectedInk: string;
  emeraldInk: string;
  emeraldBg: string;
  qrBg: string;
  qrDark: string;
}

const LIGHT_PALETTE: Palette = {
  bg: "#F7F6F3",
  card: "#FFFFFF",
  cardBorder: "rgba(28, 25, 23, 0.08)",
  inset: "#F2F0EB",
  hairline: "rgba(28, 25, 23, 0.08)",
  ink: "#1C1917",
  inkSub: "#57534E",
  inkMuted: "#A8A29E",
  brand: "#094183",
  brandSoft: "rgba(9, 65, 131, 0.10)",
  science: "#60A5FA",
  breadth: "#C4BEB5",
  actualBg: "#F3F2EE",
  actualInk: "#57534E",
  expectedBg: "#FEF3C7",
  expectedInk: "#92400E",
  emeraldInk: "#047857",
  emeraldBg: "#ECFDF5",
  qrBg: "#FFFFFF",
  qrDark: "#094183",
};

const DARK_PALETTE: Palette = {
  bg: "#141311",
  card: "#1E1D1A",
  cardBorder: "rgba(255, 250, 240, 0.09)",
  inset: "#272521",
  hairline: "rgba(255, 250, 240, 0.08)",
  ink: "#F5F3EE",
  inkSub: "#A8A29E",
  inkMuted: "#78716C",
  brand: "#7CB4FF",
  brandSoft: "rgba(124, 180, 255, 0.14)",
  science: "#60A5FA",
  breadth: "#57534E",
  actualBg: "rgba(255, 250, 240, 0.07)",
  actualInk: "#A8A29E",
  expectedBg: "rgba(251, 191, 36, 0.15)",
  expectedInk: "#FCD34D",
  emeraldInk: "#34D399",
  emeraldBg: "rgba(16, 185, 129, 0.15)",
  qrBg: "#F5F3EE",
  qrDark: "#082752",
};

const FONT_SANS =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Helvetica Neue", Arial, sans-serif';
const FONT_MONO =
  '"SF Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 128;
  ctx.scale(s, s);

  const bgGrad = ctx.createRadialGradient(92, 26, 6, 64, 64, 112);
  bgGrad.addColorStop(0, "#154D94");
  bgGrad.addColorStop(0.52, "#082752");
  bgGrad.addColorStop(1, "#041126");
  roundRectPath(ctx, 0, 0, 128, 128, 30);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Horizon line
  ctx.strokeStyle = "rgba(147,197,253,0.30)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(20, 102);
  ctx.lineTo(108, 102);
  ctx.stroke();

  // 3 Liquid-glass columns
  const cols = [
    { x: 24, y: 68, h: 30, top: "rgba(255,255,255,0.48)", bot: "rgba(147,197,253,0.16)" },
    { x: 53.5, y: 50, h: 48, top: "rgba(255,255,255,0.72)", bot: "rgba(191,219,254,0.28)" },
    { x: 83, y: 30, h: 68, top: "rgba(255,255,255,0.96)", bot: "rgba(219,234,254,0.58)" },
  ];
  for (const col of cols) {
    const g = ctx.createLinearGradient(0, col.y, 0, col.y + col.h);
    g.addColorStop(0, col.top);
    g.addColorStop(1, col.bot);
    roundRectPath(ctx, col.x, col.y, 21, col.h, 7);
    ctx.fillStyle = g;
    ctx.fill();
  }

  // Sweeping golden wing arc
  const arcGrad = ctx.createLinearGradient(20, 74, 106, 24);
  arcGrad.addColorStop(0, "#C89F52");
  arcGrad.addColorStop(0.55, "#F6E0AD");
  arcGrad.addColorStop(1, "#FFF8E1");
  ctx.strokeStyle = arcGrad;
  ctx.lineWidth = 5.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(22, 58);
  ctx.bezierCurveTo(44, 54, 68, 42, 96, 20);
  ctx.stroke();

  ctx.fillStyle = "#FFF8E1";
  ctx.beginPath();
  ctx.arc(96, 20, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function wrapTwoLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (ctx.measureText(text).width <= maxWidth) return [text];
  const words = text.split(" ");
  if (words.length === 1) {
    return [truncateText(ctx, text, maxWidth)];
  }
  let line1 = "";
  let idx = 0;
  while (idx < words.length) {
    const candidate = line1 ? `${line1} ${words[idx]}` : words[idx];
    if (ctx.measureText(candidate).width > maxWidth && line1) break;
    line1 = candidate;
    idx++;
  }
  const rest = words.slice(idx).join(" ");
  if (!rest) return [line1];
  return [line1, truncateText(ctx, rest, maxWidth)];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function getSemesterShortLabel(sem: SemesterSlot): string {
  switch (sem.term) {
    case "S1":
      return "Semester 1";
    case "S2":
      return "Semester 2";
    case "Summer":
      return "Summer Term";
    case "Winter":
      return "Winter Term";
  }
}

export async function renderPlanPosterDataUrl(
  options: PosterRenderOptions
): Promise<string> {
  const {
    planName,
    locale,
    theme,
    hideScores,
    plannedCourses,
    visibleSemesters,
    courseMap,
    summary,
    forecast,
    qrUrl,
  } = options;
  const isZh = locale === "zh";
  const p = theme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;

  // Group non-empty semesters by year
  const yearsData = ([1, 2, 3] as const)
    .map((year) => {
      const sems = visibleSemesters
        .filter((s) => s.year === year)
        .map((sem) => {
          const items = plannedCourses.filter((c) => c.semesterId === sem.id);
          return { sem, items };
        })
        .filter((entry) => entry.items.length > 0);
      const yearCredits = sems.reduce(
        (acc, entry) =>
          acc +
          entry.items.reduce(
            (s, item) => s + (courseMap.get(item.courseCode)?.credits ?? 0),
            0
          ),
        0
      );
      return { year, sems, yearCredits };
    })
    .filter((y) => y.sems.length > 0);

  // Build semester trajectory points for sparkline
  const semTrajMap = new Map<
    string,
    { order: number; sum: number; credits: number; hasActual: boolean }
  >();
  if (!hideScores) {
    for (const entry of forecast.courseForecasts) {
      const cur = semTrajMap.get(entry.semesterId) ?? {
        order: entry.semesterOrder,
        sum: 0,
        credits: 0,
        hasActual: false,
      };
      cur.sum += entry.score * entry.credits;
      cur.credits += entry.credits;
      if (entry.source === "actual") cur.hasActual = true;
      semTrajMap.set(entry.semesterId, cur);
    }
  }
  const trajPoints = Array.from(semTrajMap.entries())
    .map(([semesterId, agg]) => ({
      semesterId,
      order: agg.order,
      avg: agg.sum / agg.credits,
      isActual: agg.hasActual,
    }))
    .sort((a, b) => a.order - b.order);

  // Compute dynamic height cleanly
  const W = 1080;
  const PAD_X = 56;
  const CONTENT_W = W - PAD_X * 2;
  const HEADER_H = 120;
  const HERO_H = hideScores ? 148 : trajPoints.length > 0 ? 278 : 170;
  const CARD_H = 102;
  const CARD_GAP = 14;
  const COLS = 4;
  const CARD_W = (CONTENT_W - CARD_GAP * (COLS - 1)) / COLS;

  let bodyHeight = 0;
  if (yearsData.length === 0) {
    bodyHeight = 140;
  } else {
    for (const yd of yearsData) {
      bodyHeight += 48; // Year header
      for (const semEntry of yd.sems) {
        const rows = Math.ceil(semEntry.items.length / COLS);
        bodyHeight += 32 + rows * CARD_H + Math.max(0, rows - 1) * CARD_GAP + 24;
      }
      bodyHeight += 16;
    }
  }

  const FOOTER_H = 152;
  const H = 48 + HEADER_H + HERO_H + 34 + bodyHeight + 16 + FOOTER_H + 40;

  const DPR = 2;
  const canvas = document.createElement("canvas");
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  ctx.scale(DPR, DPR);

  // Background
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);

  let y = 48;

  // --- Header ---
  drawBrandMark(ctx, PAD_X, y + 6, 62);

  ctx.fillStyle = p.ink;
  ctx.font = `700 32px ${FONT_SANS}`;
  ctx.fillText(
    truncateText(ctx, planName || "UniMelb BSc (CS) Plan", CONTENT_W - 220),
    PAD_X + 80,
    y + 34
  );

  ctx.fillStyle = p.inkSub;
  ctx.font = `500 15px ${FONT_SANS}`;
  ctx.fillText(
    isZh
      ? "墨尔本大学 BSc (Computing & Software Systems) · 毕业规划"
      : "University of Melbourne · BSc (Computing & Software Systems)",
    PAD_X + 80,
    y + 62
  );

  // Subtle right date pill
  const dateStr = new Date().toLocaleDateString(isZh ? "zh-CN" : "en-AU", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  ctx.font = `500 13px ${FONT_MONO}`;
  const dateW = ctx.measureText(dateStr).width + 24;
  roundRectPath(ctx, W - PAD_X - dateW, y + 14, dateW, 30, 15);
  ctx.fillStyle = p.card;
  ctx.fill();
  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = p.inkMuted;
  ctx.textAlign = "center";
  ctx.fillText(dateStr, W - PAD_X - dateW / 2, y + 34);
  ctx.textAlign = "left";

  y += HEADER_H;

  // --- Hero Summary Card ---
  roundRectPath(ctx, PAD_X, y, CONTENT_W, HERO_H, 24);
  ctx.fillStyle = p.card;
  ctx.fill();
  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  const innerX = PAD_X + 32;
  const innerW = CONTENT_W - 64;

  // Compute core credits
  let coreCredits = 0;
  for (const item of plannedCourses) {
    const c = courseMap.get(item.courseCode);
    if (c?.isCore) coreCredits += c.credits;
  }
  const nonCoreScience = Math.max(0, summary.credits.science - coreCredits);
  const denom = Math.max(300, summary.credits.total);

  if (!hideScores) {
    const actualWam = summary.actualWam;
    const projectedWam = forecast.projectedWam ?? summary.projectedWam;
    const actualGrade = getUnimelbGrade(actualWam);
    const projectedGrade = getUnimelbGrade(projectedWam);

    // Actual WAM block
    ctx.fillStyle = p.inkSub;
    ctx.font = `600 13px ${FONT_SANS}`;
    ctx.fillText(isZh ? "当前实际 WAM" : "ACTUAL WAM", innerX, y + 40);

    drawFinancialWam(ctx, actualWam, innerX, y + 88, p.ink, p.inkMuted);
    if (actualGrade) {
      drawPill(
        ctx,
        actualGrade,
        innerX + 150,
        y + 62,
        p.emeraldBg,
        p.emeraldInk
      );
    }

    // Vertical divider
    ctx.fillStyle = p.hairline;
    ctx.fillRect(innerX + 236, y + 32, 1.5, 64);

    // Projected WAM block
    const projX = innerX + 266;
    ctx.fillStyle = p.brand;
    ctx.font = `600 13px ${FONT_SANS}`;
    ctx.fillText(isZh ? "预测毕业 WAM" : "PROJECTED WAM", projX, y + 40);

    drawFinancialWam(ctx, projectedWam, projX, y + 88, p.brand, p.brand);
    if (projectedGrade) {
      drawPill(
        ctx,
        projectedGrade,
        projX + 150,
        y + 62,
        p.brandSoft,
        p.brand
      );
    }

    // Right-side credit bar inside hero
    const barX = innerX + 540;
    const barW = innerW - 540;
    drawCreditMixBlock(
      ctx,
      barX,
      y + 28,
      barW,
      coreCredits,
      nonCoreScience,
      summary.credits.breadth,
      summary.credits.total,
      summary.credits.level1,
      summary.credits.level2,
      summary.credits.level3,
      denom,
      isZh,
      p
    );

    // Sparkline trajectory if points exist
    if (trajPoints.length > 0) {
      const chartY = y + 124;
      const chartH = 124;
      ctx.strokeStyle = p.hairline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(innerX, chartY);
      ctx.lineTo(innerX + innerW, chartY);
      ctx.stroke();

      drawTrajectorySparkline(
        ctx,
        innerX,
        chartY + 18,
        innerW,
        chartH - 18,
        trajPoints,
        p
      );
    }
  } else {
    // Course-plan-only hero (scores hidden)
    drawCreditMixBlock(
      ctx,
      innerX,
      y + 30,
      innerW,
      coreCredits,
      nonCoreScience,
      summary.credits.breadth,
      summary.credits.total,
      summary.credits.level1,
      summary.credits.level2,
      summary.credits.level3,
      denom,
      isZh,
      p
    );
  }

  y += HERO_H + 34;

  // --- 3-Year Course Grid ---
  if (yearsData.length === 0) {
    roundRectPath(ctx, PAD_X, y, CONTENT_W, 110, 20);
    ctx.fillStyle = p.card;
    ctx.fill();
    ctx.strokeStyle = p.cardBorder;
    ctx.stroke();
    ctx.fillStyle = p.inkMuted;
    ctx.font = `500 16px ${FONT_SANS}`;
    ctx.textAlign = "center";
    ctx.fillText(
      isZh ? "当前方案尚未排课" : "No courses planned yet",
      W / 2,
      y + 62
    );
    ctx.textAlign = "left";
    y += 140;
  } else {
    for (const yd of yearsData) {
      // Editorial Year header + 1px hairline
      ctx.fillStyle = p.ink;
      ctx.font = `700 22px ${FONT_SANS}`;
      ctx.fillText(`Year ${yd.year}`, PAD_X, y + 24);

      const yearMeta = isZh
        ? `第 ${yd.year} 年 · ${yd.yearCredits} pts`
        : `· ${yd.yearCredits} pts`;
      ctx.fillStyle = p.inkMuted;
      ctx.font = `500 14px ${FONT_SANS}`;
      ctx.fillText(yearMeta, PAD_X + 86, y + 23);

      ctx.fillStyle = p.hairline;
      ctx.fillRect(PAD_X, y + 36, CONTENT_W, 1);
      y += 48;

      for (const semEntry of yd.sems) {
        const semCredits = semEntry.items.reduce(
          (acc, it) => acc + (courseMap.get(it.courseCode)?.credits ?? 0),
          0
        );

        ctx.fillStyle = p.inkSub;
        ctx.font = `700 13px ${FONT_SANS}`;
        ctx.fillText(
          getSemesterShortLabel(semEntry.sem).toUpperCase(),
          PAD_X,
          y + 18
        );

        // Compute Semester WAM if scores visible
        let semWamText = "";
        if (!hideScores) {
          let sum = 0;
          let creds = 0;
          for (const it of semEntry.items) {
            const c = courseMap.get(it.courseCode);
            if (!c || c.isPassFail || it.score === null) continue;
            sum += it.score * c.credits;
            creds += c.credits;
          }
          if (creds > 0) {
            semWamText = `WAM ${(sum / creds).toFixed(1)}  ·  `;
          }
        }

        ctx.fillStyle = p.inkMuted;
        ctx.font = `500 13px ${FONT_MONO}`;
        ctx.textAlign = "right";
        ctx.fillText(`${semWamText}${semCredits} pts`, W - PAD_X, y + 18);
        ctx.textAlign = "left";

        y += 32;

        // Cards grid
        semEntry.items.forEach((item, idx) => {
          const course = courseMap.get(item.courseCode);
          if (!course) return;
          const col = idx % COLS;
          const row = Math.floor(idx / COLS);
          const cx = PAD_X + col * (CARD_W + CARD_GAP);
          const cy = y + row * (CARD_H + CARD_GAP);

          roundRectPath(ctx, cx, cy, CARD_W, CARD_H, 16);
          ctx.fillStyle = p.card;
          ctx.fill();
          ctx.strokeStyle = p.cardBorder;
          ctx.lineWidth = 1;
          ctx.stroke();

          // Left 4px category accent bar (clipped cleanly inside card)
          if (!course.isPlaceholder) {
            ctx.save();
            roundRectPath(ctx, cx, cy, CARD_W, CARD_H, 16);
            ctx.clip();
            ctx.fillStyle = course.isCore
              ? p.brand
              : course.category === "Science"
                ? p.science
                : p.breadth;
            ctx.fillRect(cx, cy, 4, CARD_H);
            ctx.restore();
          }

          const tx = cx + 16;
          const tw = CARD_W - 28;

          // Row 1: Code + optional score/grade pill
          ctx.fillStyle = p.ink;
          ctx.font = `700 13px ${FONT_MONO}`;
          ctx.fillText(course.code, tx, cy + 26);

          if (!hideScores && !course.isPassFail && item.score !== null) {
            const g = getUnimelbGrade(item.score);
            const label = g ? `${Math.round(item.score)} ${g}` : `${Math.round(item.score)}`;
            const isExp = item.gradeStatus === "expected";
            ctx.font = `700 11px ${FONT_MONO}`;
            const pw = ctx.measureText(label).width + 14;
            roundRectPath(ctx, cx + CARD_W - pw - 12, cy + 12, pw, 22, 7);
            ctx.fillStyle = isExp ? p.expectedBg : p.actualBg;
            ctx.fill();
            ctx.fillStyle = isExp ? p.expectedInk : p.actualInk;
            ctx.textAlign = "center";
            ctx.fillText(label, cx + CARD_W - pw / 2 - 12, cy + 27);
            ctx.textAlign = "left";
          } else if (course.isCore) {
            const label = "CORE";
            ctx.font = `700 10px ${FONT_SANS}`;
            const pw = ctx.measureText(label).width + 12;
            roundRectPath(ctx, cx + CARD_W - pw - 12, cy + 13, pw, 20, 6);
            ctx.fillStyle = p.brandSoft;
            ctx.fill();
            ctx.fillStyle = p.brand;
            ctx.textAlign = "center";
            ctx.fillText(label, cx + CARD_W - pw / 2 - 12, cy + 27);
            ctx.textAlign = "left";
          }

          // Row 2: Course name (up to 2 lines)
          ctx.fillStyle = p.inkSub;
          ctx.font = `500 13px ${FONT_SANS}`;
          const lines = wrapTwoLines(ctx, course.name, tw);
          ctx.fillText(lines[0], tx, cy + 54);
          if (lines[1]) {
            ctx.fillText(lines[1], tx, cy + 72);
          }

          // Row 3: Level + category micro-meta
          ctx.fillStyle = p.inkMuted;
          ctx.font = `500 11px ${FONT_SANS}`;
          const tag = course.isCore
            ? "CS Core"
            : course.category === "Science"
              ? "Science"
              : "Breadth";
          ctx.fillText(`L${course.level} · ${tag}`, tx, cy + 91);
        });

        const rows = Math.ceil(semEntry.items.length / COLS);
        y += rows * CARD_H + Math.max(0, rows - 1) * CARD_GAP + 24;
      }

      y += 16;
    }
  }

  y += 16;

  // --- Footer Card with Scannable QR Code ---
  roundRectPath(ctx, PAD_X, y, CONTENT_W, FOOTER_H, 24);
  ctx.fillStyle = p.card;
  ctx.fill();
  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  drawBrandMark(ctx, PAD_X + 28, y + 46, 56);

  ctx.fillStyle = p.ink;
  ctx.font = `700 20px ${FONT_SANS}`;
  ctx.fillText(
    isZh ? "墨大 BSc (CS) 选课与 WAM 规划器" : "UniMelb BSc (CS) Course & WAM Planner",
    PAD_X + 100,
    y + 62
  );

  ctx.fillStyle = p.inkSub;
  ctx.font = `500 14px ${FONT_SANS}`;
  ctx.fillText(
    isZh
      ? "微信 / 手机扫码即可查看并一键复制这份 3 年选课方案"
      : "Scan to view this 3-year degree plan or clone it to your own planner",
    PAD_X + 100,
    y + 90
  );

  ctx.fillStyle = p.inkMuted;
  ctx.font = `500 13px ${FONT_MONO}`;
  ctx.fillText(
    "imblake-lei.github.io/unimelb_gpa_tracker",
    PAD_X + 100,
    y + 115
  );

  // QR Code
  const qrDataUrl = await QRCode.toDataURL(qrUrl, {
    width: 240,
    margin: 1,
    color: {
      dark: p.qrDark,
      light: p.qrBg,
    },
    errorCorrectionLevel: "M",
  });
  const qrImg = await loadImage(qrDataUrl);
  const qrSize = 112;
  const qrX = W - PAD_X - qrSize - 24;
  const qrY = y + (FOOTER_H - qrSize) / 2;

  roundRectPath(ctx, qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 14);
  ctx.fillStyle = p.qrBg;
  ctx.fill();
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  return canvas.toDataURL("image/png");
}

function drawFinancialWam(
  ctx: CanvasRenderingContext2D,
  value: number | null,
  x: number,
  baselineY: number,
  color: string,
  decColor: string
) {
  if (value === null) {
    ctx.fillStyle = color;
    ctx.font = `700 44px ${FONT_SANS}`;
    ctx.fillText("—", x, baselineY);
    return;
  }
  const [intPart, decPart] = value.toFixed(2).split(".");
  ctx.fillStyle = color;
  ctx.font = `700 46px ${FONT_SANS}`;
  ctx.fillText(intPart, x, baselineY);
  const intW = ctx.measureText(intPart).width;

  ctx.save();
  ctx.globalAlpha = 0.58;
  ctx.fillStyle = decColor;
  ctx.font = `500 28px ${FONT_SANS}`;
  ctx.fillText(`.${decPart}`, x + intW + 2, baselineY);
  ctx.restore();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  bg: string,
  fg: string
) {
  ctx.font = `700 12px ${FONT_SANS}`;
  const w = ctx.measureText(text).width + 18;
  roundRectPath(ctx, x, y, w, 24, 12);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.fillText(text, x + w / 2, y + 16);
  ctx.textAlign = "left";
}

function drawCreditMixBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  core: number,
  science: number,
  breadth: number,
  total: number,
  l1: number,
  l2: number,
  l3: number,
  denom: number,
  isZh: boolean,
  p: Palette
) {
  ctx.fillStyle = p.inkSub;
  ctx.font = `600 13px ${FONT_SANS}`;
  ctx.fillText(isZh ? "学位学分进度" : "DEGREE CREDITS", x, y + 12);

  ctx.fillStyle = total === 300 ? p.emeraldInk : p.ink;
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.textAlign = "right";
  ctx.fillText(`${total} / 300 pts`, x + w, y + 12);
  ctx.textAlign = "left";

  // Segmented bar
  const barY = y + 26;
  const barH = 14;
  roundRectPath(ctx, x, barY, w, barH, 7);
  ctx.fillStyle = p.inset;
  ctx.fill();

  const segments = [
    { val: core, color: p.brand },
    { val: science, color: p.science },
    { val: breadth, color: p.breadth },
  ].filter((s) => s.val > 0);

  let cursor = x;
  ctx.save();
  roundRectPath(ctx, x, barY, w, barH, 7);
  ctx.clip();
  for (const seg of segments) {
    const sw = (seg.val / denom) * w;
    ctx.fillStyle = seg.color;
    ctx.fillRect(cursor, barY, Math.max(2, sw - 2), barH);
    cursor += sw;
  }
  ctx.restore();

  // Legend
  const ly = barY + 34;
  ctx.font = `500 12.5px ${FONT_SANS}`;
  const items = [
    { label: `Core ${core}`, color: p.brand },
    { label: `Science ${science}`, color: p.science },
    { label: `Breadth ${breadth}`, color: p.breadth },
  ];
  let lx = x;
  for (const item of items) {
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(lx + 4, ly - 4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.inkSub;
    ctx.fillText(item.label, lx + 13, ly);
    lx += ctx.measureText(item.label).width + 30;
  }

  ctx.fillStyle = p.inkMuted;
  ctx.font = `500 12px ${FONT_MONO}`;
  ctx.fillText(`L1 ${l1} · L2 ${l2} · L3 ${l3}`, x, ly + 22);
}

function drawTrajectorySparkline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  points: Array<{ semesterId: string; avg: number; isActual: boolean }>,
  p: Palette
) {
  const vals = points.map((pt) => pt.avg);
  const minV = Math.max(40, Math.floor((Math.min(...vals) - 5) / 5) * 5);
  const maxV = Math.min(100, Math.ceil((Math.max(...vals) + 5) / 5) * 5);
  const span = Math.max(12, maxV - minV);

  const padL = 24;
  const padR = 24;
  const padT = 20;
  const padB = 22;
  const iw = w - padL - padR;
  const ih = h - padT - padB;

  const coords = points.map((pt, i) => ({
    ...pt,
    px:
      points.length === 1
        ? x + padL + iw / 2
        : x + padL + (i / (points.length - 1)) * iw,
    py: y + padT + ((maxV - pt.avg) / span) * ih,
  }));

  // Draw line segments (solid for actual, dashed for projected)
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i];
    const b = coords[i + 1];
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.px, a.py);
    const dx = (b.px - a.px) * 0.4;
    ctx.bezierCurveTo(a.px + dx, a.py, b.px - dx, b.py, b.px, b.py);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    if (a.isActual && b.isActual) {
      ctx.strokeStyle = p.brand;
    } else {
      ctx.strokeStyle = p.science;
      ctx.setLineDash([5, 5]);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Draw nodes & labels
  for (const pt of coords) {
    ctx.beginPath();
    ctx.arc(pt.px, pt.py, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = pt.isActual ? p.brand : p.card;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = pt.isActual ? p.card : p.science;
    ctx.stroke();

    ctx.fillStyle = pt.isActual ? p.ink : p.inkSub;
    ctx.font = `600 11.5px ${FONT_MONO}`;
    ctx.textAlign = "center";
    ctx.fillText(pt.avg.toFixed(1), pt.px, pt.py - 10);

    ctx.fillStyle = p.inkMuted;
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillText(pt.semesterId, pt.px, y + h - 4);
  }
  ctx.textAlign = "left";
}
