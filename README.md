# UniMelb BSc (CS) Course & WAM Planner

**Live App**: [https://imblake-lei.github.io/unimelb_gpa_tracker/](https://imblake-lei.github.io/unimelb_gpa_tracker/)

A minimalist, interactive degree planner, prerequisite validator, Assessment/Hurdle (`NH`) simulator, and multi-factor Graduation WAM forecaster built specifically for the University of Melbourne **Bachelor of Science (Computing and Software Systems)**.

> **Disclaimer**: Built-in course offerings, prerequisites, and assessment templates are for planning reference only — always verify against the official [UniMelb Handbook](https://handbook.unimelb.edu.au/).

---

## Key Features

### 1. Editorial WAM Trajectory & Degree Visuals
- **WAM Trajectory Curve**: Clean SVG semester-by-semester chart connecting completed **Actual WAM** semesters (solid) to **Projected WAM** semesters (dashed) alongside a live **Target WAM** reference line (`75` / `80` / `85` or custom).
- **Degree Credit Mix & Grade Distribution**: Segmented 300-credit progress bar (`CS Core` / `Science` / `Breadth`) paired with an `H1 / H2A / H2B / H3 / P` grade band distribution bar and Target WAM reverse calculator.
- **Multi-Factor Graduation WAM Forecast Model (`lib/wamForecast.ts`)**: Forecasts ungraded future courses using Empirical Bayes subject-track shrinkage (`CS`, `Math`, `Other Science`, `Breadth`), damped semester momentum, manual expected overrides, `Conservative / Balanced / Optimistic` scenarios, and plausible confidence intervals.

### 2. Per-Course Assessment Breakdown & Hurdle (`NH`) Simulator (`lib/assessments.ts`)
- **URL-Verified Handbook Templates**: Built-in templates across **45 active UniMelb BSc CS / Math / Breadth subjects** (strictly verified against official 2027/2026 Handbook assessment URLs, with transparent verification badges and 1-click official Handbook links).
- **Raw Mark / Full Mark Inputs (`earned / max`)**: Enter raw marks directly (e.g., `19 / 20` → `95%`) with decimal weight support (`7.5%`, `2.5%`).
- **Bidirectional Subject Total ⇄ Final Exam Solver**: Enter a released Final Subject Mark right inside the table to back-calculate an unreleased Final Exam score, or enter an estimated Final Exam mark to project your grade.
- **Official UniMelb `NH` Policy**: Detects Hurdle failures (`NH` Technical Fail) and caps synced WAM marks at **49** per UniMelb rules. Also includes a **Paste from Handbook** text parser.

### 3. Recursive Prerequisite & UniMelb BSc Degree Validation (`lib/prerequisites.ts`, `lib/validator.ts`)
- **Boolean AST Prerequisites**: Evaluates nested `allOf` (AND), `anyOf` (OR), and `minCredits` rules — e.g., `(MAST10006 and MAST10007) or MAST10009` — and prevents failed courses (`< 50` / `NH`) from unlocking downstream prerequisites.
- **Co-requisites, Symmetric Anti-requisites & Waivers**: Catches mutually exclusive pairs (e.g., `COMP20007` vs `COMP20003`, `MAST20004` vs `MAST20006`, `MAST10008` vs `MAST10005/7`) with 1-click prior-study / coordinator waivers.
- **Strict 300-Credit BSc Rules**: Enforces the 300-credit maximum cap, standard (`50` / `62.5` overload) and Summer/Winter (`25` / `37.5` overload) limits, Level 1 max (`125`), Level 3 minimums (`75` total, `50` Science), Breadth quotas (`50–75` total, `≤ 37.5` Level 1), and all 4 mandatory CS Major Level 3 Core subjects (`COMP30023`, `SWEN30006`, `COMP30026`, `COMP30022`).
- **Pass / Fail Support**: Properly handles `SCIE10005` (*Today's Science, Tomorrow's World*) — counts toward 300 credits & Level 1 Science while excluded from Actual WAM, Projected WAM, and Target WAM credit pools (`287.5` WAM-eligible credits).

### 4. Minimalist Planner Workspace & UX
- **Un-boxed Tactile Index-Card Board**: Year-grouped horizontal 4-card-per-row layout with drag-to-move, drag-to-swap, inline per-semester WAM, removable empty slots, and floating **Undo** toast on accidental course deletion.
- **Multi-Plan Comparison & Backup**: Compare up to 4 named plans side-by-side with `localStorage` persistence and JSON Backup / Restore.
- **Slide-Over Course Catalog (`⌘K` / `/`)**: Search, filter (`All / Core / Science / Breadth / Slots`, `L1–L3`), repeatable placeholder slots with 1-click concrete replacement, and custom course creation.
- **Full EN / 中文 Bilingual Support**: Instant language toggle across the dashboard, cards, validation rules, and modals.

---

## Architecture & Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack) + React 19 + TypeScript (strict)
- **Styling & Icons**: Tailwind CSS 4 + Lucide React
- **Testing**: Vitest (**47 unit tests** across 6 suites covering WAM math, Target WAM, Multi-Factor Forecasting, Boolean AST prerequisites, failed-course blocking, co/anti-requisites, waivers, placeholders, Hurdle/`NH` 49-cap, Handbook parser, and workspace persistence)

```text
app/                      # Next.js App Router entry & warm neutral theme
components/               # Interactive UI (WamDashboard, SemesterBoard, WamForecastModal,
                          # CourseCatalog, AssessmentModal, ReplacePlaceholderModal, CustomCourseModal)
data/courses.json         # Decoupled catalog (45 active UniMelb BSc CS/Math/Breadth subjects)
lib/                      # Pure, testable domain modules + Vitest suites:
  ├── types.ts            # Domain models & recursive PrerequisiteRule AST
  ├── prerequisites.ts    # AST normalization, evaluation & bilingual formatter
  ├── validator.ts        # 300-credit cap, load, prereq/coreq/antireq, CS Core & waiver engine
  ├── assessments.ts      # 45 verified Handbook templates, Hurdle/NH engine & reverse Final solver
  ├── wam.ts              # Credit-weighted WAM, Pass/Fail exclusion & Target WAM calculator
  ├── wamForecast.ts      # Multi-factor Graduation WAM forecasting engine
  ├── placeholders.ts     # 6 repeatable Breadth/Science slot templates
  ├── semesters.ts        # Southern-Hemisphere term ordering (S1 -> Winter -> S2 -> Summer)
  ├── storage.ts          # V3 multi-plan localStorage + V2 auto-migration & validation
  ├── demoPlan.ts         # 1-click 300-credit valid BSc (CS) demo plan
  └── i18n.ts             # EN / 中文 translations & locale persistence
scripts/sync-handbook.mts # Offline annual Handbook sync CLI
```

---

## Local Development

```bash
npm install
npm run dev           # Start dev server at http://localhost:3000
npm test              # Run all 47 Vitest unit tests
npm run lint          # Run ESLint
npx tsc --noEmit      # Run TypeScript type check
npm run build         # Production build check

# Optional offline Handbook sync (dry run)
npm run sync:handbook -- --year=2027 --dry-run
```

## Deployment

This app is 100% client-side/static with zero backend dependencies:
- **GitHub Pages (Live)**: Automatically built and deployed via `.github/workflows/deploy-pages.yml` on every push to `main` → [https://imblake-lei.github.io/unimelb_gpa_tracker/](https://imblake-lei.github.io/unimelb_gpa_tracker/).
- **Vercel**: Also compatible out of the box — import the GitHub repository in [Vercel](https://vercel.com) with the default Next.js build settings (`npm run build`).
