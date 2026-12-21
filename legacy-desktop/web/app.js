let dashboard = null;
let activeSemesterFilter = "ALL";
let activeTrendMode = "courses";
let currentTheme = "system";
let settingsTimer = null;
let deleteConfirming = false;
let toastTimer = null;

function applyTheme(theme) {
  currentTheme = theme === "light" || theme === "dark" ? theme : "system";
  if (currentTheme === "system") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.dataset.theme = currentTheme;
  }
  document.querySelectorAll("#theme-switch .seg-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.theme === currentTheme);
  });
}

function splitCourseTitle(name) {
  const trimmed = String(name || "").trim();
  const match = trimmed.match(/^([A-Z]{4}\d{5})(?:\s*[-–—:]\s*|\s+)(.+)$/i);
  if (match) {
    return { code: match[1].toUpperCase(), title: match[2].trim() };
  }
  return { code: null, title: trimmed };
}

const BAND_COLORS = {
  H1: "var(--c-H1)",
  H2A: "var(--c-H2A)",
  H2B: "var(--c-H2B)",
  H3: "var(--c-H3)",
  P: "var(--c-P)",
  N: "var(--c-N)",
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function pillClass(grade) {
  return grade === "N/A" ? "pill-NA" : `pill-${grade}`;
}

function formatNum(n) {
  return Number.isInteger(n) ? String(n) : String(n);
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}

function applyStaticTranslations() {
  document.title = t("appTitle");
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    el.title = t(el.dataset.i18nTitle);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
  document.querySelectorAll("#lang-switch .seg-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.lang === currentLang);
  });
}

function renderOverview(summary) {
  document.getElementById("sum-wam").textContent = summary.wam !== null ? summary.wam.toFixed(2) : "--";
  const gradeEl = document.getElementById("sum-grade");
  gradeEl.textContent = summary.grade;
  gradeEl.className = `pill ${pillClass(summary.grade)}`;

  document.getElementById("sum-credits").textContent = t("creditsRatio", {
    used: formatNum(summary.used_credits),
    total: formatNum(summary.total_degree_credits),
  });

  const parts = [
    t(summary.total_courses === 1 ? "courseCountOne" : "courseCountMany", {
      n: summary.total_courses,
    }),
  ];
  if (summary.in_progress_courses > 0) {
    parts.push(t("activeCount", { n: summary.in_progress_courses }));
  }
  document.getElementById("sum-courses").textContent = parts.join(" · ");

  const pct = Math.min(100, (summary.used_credits / (summary.total_degree_credits || 300)) * 100);
  document.getElementById("degree-bar").style.width = `${pct}%`;

  const dist = summary.grade_distribution;
  const bands = ["H1", "H2A", "H2B", "H3", "P", "N"];
  const totalGraded = bands.reduce((sum, b) => sum + (dist[b] || 0), 0);
  const wrap = document.getElementById("dist-wrap");

  if (totalGraded === 0) {
    wrap.style.display = "none";
    return;
  }

  wrap.style.display = "block";
  document.getElementById("dist-bar").innerHTML = bands
    .filter((b) => dist[b] > 0)
    .map(
      (b) =>
        `<div class="dist-seg" style="width:${(dist[b] / totalGraded) * 100}%;background:${BAND_COLORS[b]};" title="${b}: ${dist[b]}"></div>`
    )
    .join("");

  document.getElementById("dist-legend").innerHTML = bands
    .filter((b) => dist[b] > 0)
    .map(
      (b) =>
        `<span class="dist-legend-item"><span class="dot" style="background:${BAND_COLORS[b]}"></span>${b} <strong>${dist[b]}</strong></span>`
    )
    .join("");
}

function shortCourseLabel(name) {
  const trimmed = String(name || "").trim();
  const codeMatch = trimmed.match(/^([A-Z]{4}\d{5})\b/i);
  if (codeMatch) return codeMatch[1].toUpperCase();
  return trimmed.length > 11 ? trimmed.slice(0, 10) + "…" : trimmed;
}

function renderTrendChart(semesters, targetWam) {
  const section = document.getElementById("trend-section");

  let series = [];
  if (activeTrendMode === "courses") {
    for (const sem of semesters) {
      for (const c of sem.courses) {
        if (c.stats && c.stats.score !== null) {
          series.push({
            label: shortCourseLabel(c.name),
            fullName: c.name,
            val: c.stats.score,
            semester: sem.semester,
            grade: c.stats.grade,
          });
        }
      }
    }
  } else {
    series = semesters
      .filter((s) => s.wam !== null)
      .map((s) => ({
        label: s.semester,
        fullName: s.semester,
        val: s.wam,
        semester: s.semester,
        grade: s.grade,
      }));
  }

  if (series.length === 0) {
    section.style.display = "none";
    return;
  }

  section.style.display = "block";
  document.getElementById("trend-target-tag").textContent = t("trendTarget", {
    val: formatNum(targetWam),
  });

  const width = 920;
  const isCourseMode = activeTrendMode === "courses";
  const height = isCourseMode ? 176 : 148;
  const padX = 52;
  const padTop = isCourseMode ? 32 : 26;
  const padBot = isCourseMode ? 38 : 26;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBot;

  const allVals = [...series.map((p) => p.val), targetWam];
  const minY = Math.max(0, Math.floor((Math.min(...allVals) - 6) / 5) * 5);
  const maxY = Math.min(100, Math.ceil((Math.max(...allVals) + 4) / 5) * 5);
  const spanY = Math.max(10, maxY - minY);

  const yPos = (v) => padTop + ((maxY - v) / spanY) * innerH;

  const pts = series.map((item, i) => ({
    x: series.length === 1 ? padX + innerW / 2 : padX + (i / (series.length - 1)) * innerW,
    y: yPos(item.val),
    ...item,
  }));

  const targetY = yPos(targetWam);
  const linePts = pts.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPath =
    pts.length > 1
      ? `M ${pts[0].x},${height - padBot} L ${pts.map((p) => `${p.x},${p.y}`).join(" L ")} L ${pts[pts.length - 1].x},${height - padBot} Z`
      : "";

  // Subtle semester dividers & group labels in Courses mode
  let semDecorations = "";
  if (isCourseMode) {
    const groups = [];
    for (let i = 0; i < pts.length; i++) {
      const last = groups[groups.length - 1];
      if (!last || last.semester !== pts[i].semester) {
        groups.push({ semester: pts[i].semester, startIdx: i, endIdx: i });
      } else {
        last.endIdx = i;
      }
    }
    if (groups.length > 1) {
      semDecorations = groups
        .map((g, gi) => {
          const midX = (pts[g.startIdx].x + pts[g.endIdx].x) / 2;
          let divider = "";
          if (gi > 0) {
            const divX = (pts[g.startIdx - 1].x + pts[g.startIdx].x) / 2;
            divider = `<line x1="${divX}" y1="${padTop - 8}" x2="${divX}" y2="${height - padBot + 4}" stroke="var(--border-strong)" stroke-dasharray="3,3" stroke-width="1" />`;
          }
          return `${divider}<text x="${midX}" y="13" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--text-tertiary)">${escapeHtml(g.semester)}</text>`;
        })
        .join("");
    }
  }

  const labelFontSize = pts.length > 10 ? 9.5 : 10.5;
  const nodes = pts
    .map((p, idx) => {
      const dotStroke = isCourseMode && BAND_COLORS[p.grade] ? BAND_COLORS[p.grade] : "var(--accent)";
      return `
      <g class="chart-node" data-idx="${idx}">
        <circle cx="${p.x}" cy="${p.y}" r="14" fill="transparent" />
        <circle class="chart-node-dot" cx="${p.x}" cy="${p.y}" r="4.5" fill="var(--surface)" stroke="${dotStroke}" stroke-width="2.5" />
        <text x="${p.x}" y="${p.y - 11}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--text)">${p.val.toFixed(1)}</text>
        <text x="${p.x}" y="${height - (isCourseMode ? 10 : 5)}" text-anchor="middle" font-size="${labelFontSize}" fill="var(--text-tertiary)">${escapeHtml(p.label)}</text>
      </g>
    `;
    })
    .join("");

  const chartEl = document.getElementById("trend-chart");
  chartEl.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;display:block;">
      <defs>
        <linearGradient id="wamArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      ${semDecorations}
      <line x1="${padX}" y1="${targetY}" x2="${width - padX}" y2="${targetY}" stroke="var(--text-tertiary)" stroke-opacity="0.45" stroke-dasharray="4,4" stroke-width="1"/>
      ${areaPath ? `<path d="${areaPath}" fill="url(#wamArea)" />` : ""}
      ${pts.length > 1 ? `<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${linePts}" />` : ""}
      ${nodes}
    </svg>
    <div class="chart-tooltip" id="chart-tooltip"></div>
  `;

  const tooltip = document.getElementById("chart-tooltip");
  chartEl.querySelectorAll(".chart-node").forEach((nodeEl) => {
    nodeEl.addEventListener("mouseenter", () => {
      const p = pts[Number(nodeEl.dataset.idx)];
      if (!p) return;
      const pctX = Math.max(12, Math.min(88, (p.x / width) * 100));
      const pctY = (p.y / height) * 100;
      const titleText = isCourseMode ? p.fullName : p.semester;
      tooltip.innerHTML = `
        <div class="chart-tooltip-title">${escapeHtml(titleText)}</div>
        <div class="chart-tooltip-meta">
          ${isCourseMode ? `<span>${escapeHtml(p.semester)}</span><span>·</span>` : ""}
          <span class="chart-tooltip-score">${p.val.toFixed(isCourseMode ? 1 : 2)}</span>
          <span class="pill ${pillClass(p.grade)}" style="padding:1px 6px;font-size:10.5px;">${p.grade}</span>
        </div>
      `;
      tooltip.style.left = `${pctX}%`;
      tooltip.style.top = `${pctY}%`;
      tooltip.classList.add("show");
    });
    nodeEl.addEventListener("mouseleave", () => {
      tooltip.classList.remove("show");
    });
  });
}

function renderSemesterFilter(semesters) {
  const bar = document.getElementById("filter-bar");
  const container = document.getElementById("semester-filter");
  if (semesters.length <= 1) {
    bar.style.display = "none";
    activeSemesterFilter = "ALL";
    return;
  }

  if (activeSemesterFilter !== "ALL" && !semesters.some((s) => s.semester === activeSemesterFilter)) {
    activeSemesterFilter = "ALL";
  }

  bar.style.display = "flex";
  const options = ["ALL", ...semesters.map((s) => s.semester)];
  container.innerHTML = options
    .map(
      (opt) =>
        `<button class="seg-btn ${activeSemesterFilter === opt ? "active" : ""}" data-sem="${escapeHtml(opt)}">${opt === "ALL" ? escapeHtml(t("filterAll")) : escapeHtml(opt)}</button>`
    )
    .join("");
}

function renderSemesters(semesters) {
  const container = document.getElementById("semesters-container");
  if (semesters.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p>${escapeHtml(t("emptyTitle"))}</p>
        <button class="btn btn-primary" id="empty-add-btn">${escapeHtml(t("emptyAddBtn"))}</button>
      </div>
    `;
    document.getElementById("empty-add-btn").addEventListener("click", () => openModal(null));
    return;
  }

  const visible =
    activeSemesterFilter === "ALL"
      ? semesters
      : semesters.filter((s) => s.semester === activeSemesterFilter);

  container.innerHTML = visible
    .map((sem) => {
      const cards = sem.courses
        .map((c) => {
          const s = c.stats;
          const pct = Math.round(s.graded_weight * 100);
          const isInProgress = s.status === "In-Progress";
          const statusSub = isInProgress
            ? `<span class="inprogress-dot">${escapeHtml(t("gradedPct", { pct }))}</span>`
            : s.status === "Planned"
            ? `<span>${escapeHtml(t("planned"))}</span>`
            : "";

          const inferredHtml = s.inferred_final
            ? `
                  <div class="item-line item-auto">
                    <span class="item-name">${escapeHtml(t("finalAutoLabel"))}</span>
                    <span class="item-vals">
                      <span class="item-score">${formatNum(s.inferred_final.score)}/100</span>
                      <span class="item-weight">${Math.round(s.inferred_final.weight * 100)}%</span>
                    </span>
                  </div>`
            : "";

          const itemsHtml =
            c.items.length > 0 || inferredHtml
              ? `<div class="items-wrap">${c.items
                  .map((it) => {
                    const maxScore = it.max_score || 100;
                    const isCustomMax = Math.abs(maxScore - 100) > 0.001;
                    const scoreText = isCustomMax
                      ? `${formatNum(it.score)}/${formatNum(maxScore)}`
                      : formatNum(it.score);
                    const scoreTitle = isCustomMax
                      ? ` title="${Math.round((it.score / maxScore) * 1000) / 10}%"`
                      : "";
                    return `
                  <div class="item-line">
                    <span class="item-name">${escapeHtml(it.item_name)}</span>
                    <span class="item-vals">
                      <span class="item-score"${scoreTitle}>${scoreText}</span>
                      <span class="item-weight">${Math.round(it.weight * 100)}%</span>
                    </span>
                  </div>`;
                  })
                  .join("")}${inferredHtml}</div>`
              : "";

          const { code, title } = splitCourseTitle(c.name);
          return `
            <article class="course-card" data-course-id="${escapeHtml(c.id)}">
              <div class="course-head">
                <div class="course-head-left">
                  ${code ? `<span class="course-code">${escapeHtml(code)}</span>` : ""}
                  <div class="course-name" title="${escapeHtml(c.name)}">${escapeHtml(title)}</div>
                  <div class="course-sub">
                    <span>${escapeHtml(t("creditShort", { credit: formatNum(c.credit) }))}</span>
                    ${statusSub ? `<span>·</span>${statusSub}` : ""}
                  </div>
                </div>
                <div class="course-right">
                  <span class="course-score">${s.score !== null ? s.score.toFixed(1) : "--"}</span>
                  <span class="pill ${pillClass(s.grade)}">${s.grade}</span>
                </div>
              </div>
              ${isInProgress ? `<div class="mini-progress"><div class="mini-progress-fill" style="width:${pct}%"></div></div>` : ""}
              ${itemsHtml}
            </article>
          `;
        })
        .join("");

      return `
        <div class="semester-section">
          <div class="semester-head">
            <span class="semester-title">${escapeHtml(sem.semester)}</span>
            <span class="semester-stat">
              <span>${sem.wam !== null ? sem.wam.toFixed(2) : "--"}</span>
              <span class="pill ${pillClass(sem.grade)}">${sem.grade}</span>
            </span>
          </div>
          <div class="course-grid">${cards}</div>
        </div>
      `;
    })
    .join("");
}

function populateCourseSimSelect(semesters) {
  const select = document.getElementById("sim-course-select");
  const prev = select.value;
  const active = semesters.flatMap((s) => s.courses).filter((c) => c.stats.status !== "Completed");

  if (active.length === 0) {
    select.innerHTML = `<option value="">${escapeHtml(t("noActiveCourses"))}</option>`;
    return;
  }

  select.innerHTML = active
    .map(
      (c) =>
        `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${Math.round(c.stats.graded_weight * 100)}%)</option>`
    )
    .join("");

  if (active.some((c) => c.id === prev)) {
    select.value = prev;
  }
}

async function runGlobalSim(persist = false) {
  const target = parseFloat(document.getElementById("sim-target-wam").value);
  const credits = parseFloat(document.getElementById("sim-total-credits").value);
  const out = document.getElementById("global-sim-out");

  if (Number.isNaN(target) || Number.isNaN(credits) || credits <= 0) {
    out.innerHTML = `<span class="sim-big">--</span><span class="sim-detail"></span>`;
    return;
  }

  const res = await window.pywebview.api.simulate_global(target, credits);
  if (res.status === "no_courses") {
    out.innerHTML = `<span class="sim-big">${res.required_avg.toFixed(1)}</span><span class="sim-detail">${escapeHtml(t("simAcrossCredits", { credits: formatNum(res.remaining_credits) }))}</span>`;
  } else if (res.status === "no_remaining") {
    out.innerHTML = `<span class="sim-big">${res.current_wam.toFixed(2)}</span><span class="sim-detail">${escapeHtml(t("simDegreeComplete"))}</span>`;
  } else if (res.status === "impossible") {
    out.innerHTML = `<span class="sim-big impossible">${res.required_avg.toFixed(1)}</span><span class="sim-detail">${escapeHtml(t("simUnreachableCredits", { credits: formatNum(res.remaining_credits) }))}</span>`;
  } else if (res.status === "already_reached") {
    out.innerHTML = `<span class="sim-big ok">${escapeHtml(t("simSecured"))}</span><span class="sim-detail">${escapeHtml(t("simCreditsLeft", { credits: formatNum(res.remaining_credits) }))}</span>`;
  } else {
    out.innerHTML = `<span class="sim-big">${res.required_avg.toFixed(1)}</span><span class="sim-detail">${escapeHtml(t("simAvgRemaining", { credits: formatNum(res.remaining_credits) }))}</span>`;
  }

  if (persist) {
    clearTimeout(settingsTimer);
    settingsTimer = setTimeout(async () => {
      const updated = await window.pywebview.api.update_settings(target, credits);
      dashboard = updated;
      renderOverview(updated.summary);
      renderTrendChart(updated.semesters, updated.settings.target_wam);
    }, 350);
  }
}

async function runCourseSim() {
  const courseId = document.getElementById("sim-course-select").value;
  const target = parseFloat(document.getElementById("sim-course-target").value);
  const out = document.getElementById("course-sim-out");

  if (!courseId || Number.isNaN(target)) {
    out.innerHTML = `<span class="sim-big">--</span><span class="sim-detail"></span>`;
    return;
  }

  const res = await window.pywebview.api.simulate_course(courseId, target);
  const remPct = Math.round((res.remaining_weight || 0) * 100);
  if (res.status === "impossible") {
    out.innerHTML = `<span class="sim-big impossible">${res.required_score.toFixed(1)}</span><span class="sim-detail">${escapeHtml(t("simUnreachablePct", { pct: remPct }))}</span>`;
  } else if (res.status === "already_reached") {
    out.innerHTML = `<span class="sim-big ok">${escapeHtml(t("simSecured"))}</span><span class="sim-detail">${escapeHtml(t("simPctLeft", { pct: remPct }))}</span>`;
  } else if (res.status === "feasible") {
    out.innerHTML = `<span class="sim-big">${res.required_score.toFixed(1)}</span><span class="sim-detail">${escapeHtml(t("simNeededPct", { pct: remPct }))}</span>`;
  } else {
    out.innerHTML = `<span class="sim-big">--</span><span class="sim-detail"></span>`;
  }
}

function renderAll(data) {
  dashboard = data;
  setCurrentLang(data.settings.language || "en");
  applyTheme(data.settings.theme || "system");
  applyStaticTranslations();
  document.getElementById("sim-target-wam").value = data.settings.target_wam;
  document.getElementById("sim-total-credits").value = data.settings.total_credits;

  const semSelect = document.getElementById("edit-semester");
  if (semSelect.options.length === 0) {
    semSelect.innerHTML = data.semester_options
      .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
      .join("");
  }

  renderOverview(data.summary);
  renderTrendChart(data.semesters, data.settings.target_wam);
  renderSemesterFilter(data.semesters);
  renderSemesters(data.semesters);
  populateCourseSimSelect(data.semesters);
  runGlobalSim(false);
  runCourseSim();
}

/* Modal & Assessment Rows */
function updateInferredFinalPreview() {
  const preview = document.getElementById("inferred-final-row");
  const finalRaw = document.getElementById("edit-final-score").value.trim();
  if (finalRaw === "") {
    preview.style.display = "none";
    return;
  }
  const finalScore = parseFloat(finalRaw);
  if (Number.isNaN(finalScore) || finalScore < 0 || finalScore > 100) {
    preview.style.display = "none";
    return;
  }

  let totalWeight = 0;
  let weightedSum = 0;
  for (const r of document.querySelectorAll("#items-editor .item-edit-row")) {
    const w = parseFloat(r.querySelector(".it-weight").value);
    const s = parseFloat(r.querySelector(".it-score").value);
    const mRaw = r.querySelector(".it-max").value.trim();
    const m = mRaw === "" ? 100 : parseFloat(mRaw);
    if (!Number.isNaN(w) && w > 0 && !Number.isNaN(s) && !Number.isNaN(m) && m > 0) {
      totalWeight += w / 100;
      weightedSum += (w / 100) * ((s / m) * 100);
    }
  }

  const remaining = Math.round((1 - totalWeight) * 10000) / 10000;
  if (totalWeight <= 0 || remaining <= 0.0001) {
    preview.style.display = "none";
    return;
  }

  const deduced = Math.round(((finalScore - weightedSum) / remaining) * 100) / 100;
  const remPct = Math.round(remaining * 1000) / 10;
  const isInvalid = deduced < 0 || deduced > 100;
  preview.style.display = "grid";
  preview.classList.toggle("invalid", isInvalid);
  preview.innerHTML = `
    <span class="inferred-final-label">${escapeHtml(t("finalAutoLabel"))}</span>
    <span class="inferred-final-weight">${remPct}%</span>
    <span class="inferred-final-score">${formatNum(deduced)} / 100${isInvalid ? ` · ${escapeHtml(t("finalOutOfRange"))}` : ""}</span>
    <span></span>
  `;
}

function updateWeightPill() {
  const weights = Array.from(document.querySelectorAll("#items-editor .it-weight")).map(
    (el) => parseFloat(el.value) || 0
  );
  const sum = Math.round(weights.reduce((a, b) => a + b, 0) * 10) / 10;
  const pill = document.getElementById("weight-pill");
  const hasFinal = document.getElementById("edit-final-score").value.trim() !== "";
  pill.textContent = `${sum}%`;
  pill.className =
    "weight-pill" +
    (sum > 100.01 ? " over" : Math.abs(sum - 100) < 0.05 || (hasFinal && sum < 100) ? " done" : "");
  updateInferredFinalPreview();
}

function addItemRow(name = "", weightPct = "", score = "", maxScore = "") {
  const editor = document.getElementById("items-editor");
  const row = document.createElement("div");
  row.className = "item-edit-row";
  const maxVal = maxScore !== "" && Math.abs(Number(maxScore) - 100) > 0.001 ? maxScore : "";
  row.innerHTML = `
    <input type="text" class="it-name" placeholder="${escapeHtml(t("itemPlaceholderName"))}" value="${escapeHtml(name)}" />
    <input type="number" class="it-weight" placeholder="%" min="0" max="100" step="1" value="${weightPct}" />
    <div class="score-pair">
      <input type="number" class="it-score" placeholder="${escapeHtml(t("itemPlaceholderScore"))}" min="0" step="0.5" value="${score}" />
      <span class="score-slash">/</span>
      <input type="number" class="it-max" placeholder="100" min="0.5" step="1" value="${maxVal}" />
    </div>
    <button type="button" class="remove-btn" title="${escapeHtml(t("removeItemTitle"))}">×</button>
  `;
  row.querySelector(".remove-btn").addEventListener("click", () => {
    row.remove();
    updateWeightPill();
  });
  row.querySelector(".it-weight").addEventListener("input", updateWeightPill);
  row.querySelector(".it-score").addEventListener("input", updateInferredFinalPreview);
  row.querySelector(".it-max").addEventListener("input", updateInferredFinalPreview);
  editor.appendChild(row);
  updateWeightPill();
}

function resetDeleteBtn() {
  deleteConfirming = false;
  const btn = document.getElementById("delete-course-btn");
  btn.textContent = t("deleteBtn");
  btn.classList.remove("confirming");
}

function openModal(course = null) {
  document.getElementById("modal-error").textContent = "";
  resetDeleteBtn();

  document.getElementById("modal-title").textContent = course ? t("modalEditTitle") : t("modalAddTitle");
  document.getElementById("edit-id").value = course ? course.id : "";
  document.getElementById("edit-name").value = course ? course.name : "";
  document.getElementById("edit-credit").value = course ? course.credit : 12.5;
  document.getElementById("edit-final-score").value =
    course && course.final_score !== null && course.final_score !== undefined ? course.final_score : "";

  const semSelect = document.getElementById("edit-semester");
  const lastSem =
    dashboard && dashboard.semesters.length > 0
      ? dashboard.semesters[dashboard.semesters.length - 1].semester
      : "Y1S1";
  const defaultSem =
    (course && course.semester) ||
    (activeSemesterFilter !== "ALL" ? activeSemesterFilter : lastSem);
  if (!Array.from(semSelect.options).some((o) => o.value === defaultSem)) {
    semSelect.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(defaultSem)}">${escapeHtml(defaultSem)}</option>`);
  }
  semSelect.value = defaultSem;

  const delBtn = document.getElementById("delete-course-btn");
  delBtn.style.visibility = course ? "visible" : "hidden";

  const editor = document.getElementById("items-editor");
  editor.innerHTML = "";
  if (course && course.items.length > 0) {
    course.items.forEach((it) =>
      addItemRow(it.item_name, Math.round(it.weight * 1000) / 10, it.score, it.max_score ?? "")
    );
  } else {
    addItemRow();
  }

  document.getElementById("course-modal").classList.add("open");
  document.getElementById("edit-name").focus();
}

function closeModal() {
  document.getElementById("course-modal").classList.remove("open");
  resetDeleteBtn();
}

async function saveCourseFromModal() {
  const errEl = document.getElementById("modal-error");
  errEl.textContent = "";

  const rows = Array.from(document.querySelectorAll("#items-editor .item-edit-row"));
  const items = [];
  for (const r of rows) {
    const item_name = r.querySelector(".it-name").value.trim();
    const wRaw = r.querySelector(".it-weight").value.trim();
    const sRaw = r.querySelector(".it-score").value.trim();
    const mRaw = r.querySelector(".it-max").value.trim();
    if (!item_name && !wRaw && !sRaw && !mRaw) continue;
    items.push({
      item_name,
      weight: wRaw === "" ? "" : parseFloat(wRaw) / 100,
      score: sRaw === "" ? "" : parseFloat(sRaw),
      max_score: mRaw === "" ? "" : parseFloat(mRaw),
    });
  }

  const payload = {
    id: document.getElementById("edit-id").value || null,
    name: document.getElementById("edit-name").value.trim(),
    semester: document.getElementById("edit-semester").value,
    credit: document.getElementById("edit-credit").value,
    final_score: document.getElementById("edit-final-score").value.trim(),
    items,
  };

  try {
    const data = await window.pywebview.api.save_course(payload);
    renderAll(data);
    closeModal();
  } catch (err) {
    errEl.textContent = err.message || String(err);
  }
}

/* Event Bindings */
document.getElementById("add-course-btn").addEventListener("click", () => openModal(null));
document.getElementById("cancel-modal-btn").addEventListener("click", closeModal);
document.getElementById("add-item-btn").addEventListener("click", () => addItemRow());
document.getElementById("save-course-btn").addEventListener("click", saveCourseFromModal);
document.getElementById("edit-final-score").addEventListener("input", updateWeightPill);

document.getElementById("course-modal").addEventListener("click", (e) => {
  if (e.target.id === "course-modal") closeModal();
});

document.getElementById("delete-course-btn").addEventListener("click", async () => {
  const btn = document.getElementById("delete-course-btn");
  if (!deleteConfirming) {
    deleteConfirming = true;
    btn.textContent = t("confirmDeleteBtn");
    btn.classList.add("confirming");
    return;
  }
  const id = document.getElementById("edit-id").value;
  if (!id) return;
  const data = await window.pywebview.api.delete_course(id);
  renderAll(data);
  closeModal();
  showToast(t("toastDeleted"));
});

document.getElementById("semesters-container").addEventListener("click", (e) => {
  const card = e.target.closest(".course-card");
  if (!card || !dashboard) return;
  const id = card.dataset.courseId;
  const course = dashboard.semesters.flatMap((s) => s.courses).find((c) => c.id === id);
  if (course) openModal(course);
});

document.getElementById("semester-filter").addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn || !dashboard) return;
  activeSemesterFilter = btn.dataset.sem;
  renderSemesterFilter(dashboard.semesters);
  renderSemesters(dashboard.semesters);
});

document.getElementById("sim-tabs").addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn) return;
  document.querySelectorAll("#sim-tabs .seg-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  const tab = btn.dataset.tab;
  document.getElementById("panel-global").style.display = tab === "global" ? "block" : "none";
  document.getElementById("panel-course").style.display = tab === "course" ? "block" : "none";
});

document.getElementById("trend-tabs").addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn || !dashboard) return;
  activeTrendMode = btn.dataset.mode;
  document.querySelectorAll("#trend-tabs .seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === activeTrendMode);
  });
  renderTrendChart(dashboard.semesters, dashboard.settings.target_wam);
});

document.getElementById("sim-target-wam").addEventListener("input", () => runGlobalSim(true));
document.getElementById("sim-total-credits").addEventListener("input", () => runGlobalSim(true));
document.getElementById("sim-course-select").addEventListener("change", runCourseSim);
document.getElementById("sim-course-target").addEventListener("input", runCourseSim);

document.querySelectorAll("[data-wam]").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.getElementById("sim-target-wam").value = chip.dataset.wam;
    runGlobalSim(true);
  });
});

document.querySelectorAll("[data-cscore]").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.getElementById("sim-course-target").value = chip.dataset.cscore;
    runCourseSim();
  });
});

/* Language Switcher */
document.getElementById("lang-switch").addEventListener("click", async (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn) return;
  const lang = btn.dataset.lang;
  if (lang === currentLang) return;
  const updated = await window.pywebview.api.set_language(lang);
  renderAll(updated);
});

/* Topbar Menu & Theme Switch */
const menuPopover = document.getElementById("menu-popover");
document.getElementById("menu-btn").addEventListener("click", (e) => {
  e.stopPropagation();
  menuPopover.classList.toggle("open");
});

menuPopover.addEventListener("click", (e) => e.stopPropagation());

document.getElementById("theme-switch").addEventListener("click", async (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn) return;
  const theme = btn.dataset.theme;
  if (theme === currentTheme) return;
  applyTheme(theme);
  const updated = await window.pywebview.api.set_theme(theme);
  dashboard = updated;
});

document.addEventListener("click", () => menuPopover.classList.remove("open"));

document.getElementById("export-btn").addEventListener("click", async () => {
  menuPopover.classList.remove("open");
  try {
    const res = await window.pywebview.api.export_backup();
    if (res.ok) showToast(t("toastExported"));
  } catch (err) {
    showToast(err.message || t("toastExportFailed"));
  }
});

document.getElementById("import-btn").addEventListener("click", async () => {
  menuPopover.classList.remove("open");
  try {
    const res = await window.pywebview.api.import_backup();
    if (res.ok && res.dashboard) {
      renderAll(res.dashboard);
      showToast(t("toastImported"));
    }
  } catch (err) {
    showToast(err.message || t("toastImportFailed"));
  }
});

/* Keyboard Shortcuts */
document.addEventListener("keydown", (e) => {
  const modalOpen = document.getElementById("course-modal").classList.contains("open");
  if (e.key === "Escape") {
    menuPopover.classList.remove("open");
    if (modalOpen) closeModal();
  } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n" && !modalOpen) {
    e.preventDefault();
    openModal(null);
  } else if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === "s" || e.key === "Enter") && modalOpen) {
    e.preventDefault();
    saveCourseFromModal();
  }
});

window.addEventListener("pywebviewready", async () => {
  const data = await window.pywebview.api.get_dashboard();
  renderAll(data);
});
