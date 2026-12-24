<div align="center">

<img src="./app/icon.svg" alt="UniMelb Course & WAM Planner Icon" width="56" height="56" />

# UniMelb BSc (CS) Course & WAM Planner

**A minimalist, local-first degree planner, prerequisite validator, Hurdle (`NH`) simulator, and Graduation WAM forecaster built for the University of Melbourne Bachelor of Science (Computing & Software Systems).**

<p>
  <a href="https://imblake-lei.github.io/unimelb_gpa_tracker/"><strong>Launch Live App ↗</strong></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-16-111111?style=flat-square&logo=next.js" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-111111?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-111111?style=flat-square&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-111111?style=flat-square&logo=tailwindcss" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Supabase-Optional_RLS_Sync-111111?style=flat-square&logo=supabase" alt="Supabase" />
  <img src="https://img.shields.io/badge/Vitest-74_Tests_Passing-15803d?style=flat-square&logo=vitest" alt="74 Tests Passing" />
  <img src="https://img.shields.io/badge/UI-EN_%2F_%E4%B8%AD%E6%96%87-1d4ed8?style=flat-square" alt="EN / 中文" />
</p>

<br />

<a href="https://imblake-lei.github.io/unimelb_gpa_tracker/">
  <img src="./app/opengraph-image.png" alt="UniMelb BSc (CS) Course & WAM Planner Preview" width="100%" />
</a>

</div>

---

## Why This Exists

Planning a 3-year UniMelb BSc (CS) degree usually means juggling Handbook tabs, spreadsheets, and mental math for 300-credit rules, nested prerequisites, Breadth quotas, and Hurdle (`NH`) policies.

This app turns that entire workflow into a fast, calm, single-page workspace — **free, zero sign-up required, local-first by default**, with optional cross-device cloud sync and one-click sharing.

> **Disclaimer**: Built-in offerings, prerequisites, and assessment templates are for planning reference only — always verify final enrollment decisions against the official [UniMelb Handbook](https://handbook.unimelb.edu.au/).

---

## Key Features

### Analytics & WAM Forecasting
- **WAM Perspective Switcher & Target Cutoffs**: Toggle seamlessly between **Overall WAM**, **Level 2/3 WAM**, and **CS Core WAM**, with semantic target presets (`75 H2A`, `80 H1`, `85 Top`, or custom) and reverse required-average calculation.
- **Editorial WAM Trajectory Curve**: Interactive SVG chart connecting completed **Actual WAM** semesters (solid) to **Projected WAM** semesters (dashed) against your live Target line, paired with financial-grade animated WAM typography.
- **Multi-Factor Graduation WAM Forecast** (`lib/wamForecast.ts`): Projects ungraded future subjects using Empirical Bayes subject-track shrinkage (`CS`, `Math`, `Other Science`, `Breadth`), damped semester momentum, manual overrides, and `Conservative / Balanced / Optimistic` scenarios.
- **Degree Credit Mix & Grade Bands**: Segmented 300-credit progress bar (`CS Core / Science / Breadth`), `H1–P` grade distribution bar, and accurate `Pass/Fail` handling (`SCIE10005` counts toward 300 credits while excluded from the `287.5`-credit WAM pool).

### UniMelb Rules & Assessment Engine
- **45 URL-Verified Handbook Subjects**: Built-in BSc CS, Math, and Breadth catalog verified against official 2026–2027 Handbook assessment URLs, plus 6 repeatable placeholder slots (with 1-click concrete replacement) and custom course creation.
- **Recursive Prerequisite & Degree Validator** (`lib/prerequisites.ts`, `lib/validator.ts`):
  - Evaluates nested Boolean AST rules (`allOf`, `anyOf`, `minCredits`), e.g. `(MAST10006 and MAST10007) or MAST10009`.
  - Blocks failed subjects (`< 50` or `NH`) from unlocking downstream prerequisites.
  - Enforces co-requisites, symmetric anti-requisites (`COMP20007` vs `COMP20003`, `MAST20004` vs `MAST20006`, etc.) with 1-click waivers, 300-credit cap, term load/overload limits, Level 1/3 bounds, Breadth quotas (`50–75`), and all 4 mandatory Level 3 CS Core subjects.
- **Assessment Breakdown & Hurdle (`NH`) Simulator** (`lib/assessments.ts`):
  - Enter raw marks (`earned / max`) with decimal weight support (`7.5%`, `2.5%`).
  - Bidirectional **Subject Total ⇄ Final Exam** solver to back-calculate an unreleased exam score or project your final mark.
  - Enforces official UniMelb **NH Technical Fail (49-cap)** policy and includes a **Paste from Handbook** text parser.

### Planning, Comparison & Sharing
- **Tactile Multi-Plan Workspace**: Drag-to-move/swap across 3 years (`S1 → Winter → S2 → Summer`), manage up to 4 named plans, add per-course personal notes, tag semester workload (`Light / Balanced / Heavy`), and recover mistakes via floating **Undo** toast.
- **Side-by-Side Plan Diff Modal** (`lib/planDiff.ts`): Compare any two plans to inspect credit/WAM deltas, added/removed courses, and courses shifted across semesters.
- **One-Click High-Res Plan Poster** (`lib/posterExport.ts`): Pure Canvas 2D retina PNG generator (`1080px` @ 2× DPI) featuring WAM trajectory, 300-credit breakdown, 3-year grid, scannable QR code, **Warm Linen / Warm Obsidian** themes, and a **Hide Marks (Plan Only)** privacy toggle.
- **Read-Only Share Links** (`lib/shareLink.ts`): Compact UTF-8 safe base64url `?share=` links with optional score hiding. Recipients enter a safe read-only preview with 1-click **Clone to My Plans** without touching their own workspace.

### Craft, Sync & Mobile Experience
- **Warm Linen & Warm Obsidian Dark Mode**: Carefully tuned `#F7F6F3` light canvas and `#141311` dark canvas with warm `stone-*` neutrals and anti-flash hydration.
- **Local-First + Optional Cloud Sync**: Everything works offline in `localStorage` with JSON Backup/Restore. Sign in with email + password to enable silent debounced cloud sync via Supabase (`ap-southeast-1`) with per-user Row-Level Security (`auth.uid() = user_id`) and local-vs-cloud conflict resolution.
- **Mobile-First & Bilingual**: Sticky `All / Y1 / Y2 / Y3` tabs, touch move picker, bottom-sheet drawers/modals, `⌘K` quick catalog, and instant **EN / 中文** switching.

---

## Engineering Highlights

| Area | Implementation |
| --- | --- |
| **Domain Engine** | Pure, framework-agnostic TypeScript modules in `lib/` covered by **74 Vitest unit tests** across 10 test suites. |
| **Static Export** | Builds to a 100% static bundle deployed automatically to GitHub Pages via GitHub Actions with zero server cost. |
| **Privacy & Auth** | Local-first by default; optional Supabase sync enforces strict per-user PostgreSQL RLS (`auth.uid() = user_id`). |
| **Zero-Server Sharing** | Stateless `?share=` URL encoding + client-side Canvas 2D retina poster rendering with embedded QR codes. |

<details>
<summary><strong>Project Structure</strong></summary>

```text
app/
  ├── globals.css                     # Warm Linen & Warm Obsidian theme tokens
  ├── layout.tsx                      # Geist fonts, anti-flash theme script, OG metadata, Analytics
  ├── page.tsx                        # Server entry loading data/courses.json
  ├── icon.svg / apple-icon.png       # Custom M-3 brand mark & iOS icon
  └── opengraph-image.png             # Static 1200×630 editorial social preview
components/
  ├── PlannerApp.tsx                  # Root workspace, multi-plan state, cloud sync, share preview, undo
  ├── WamDashboard.tsx                # WAM perspective switcher, SVG trajectory, credit/grade bars
  ├── WamForecastModal.tsx            # Multi-factor Graduation WAM forecast & scenario breakdown
  ├── SemesterBoard.tsx               # 3-year board, mobile tabs, waivers, pressure tags, course cards
  ├── CourseCatalog.tsx               # ⌘K slide-over catalog, filters, placeholders
  ├── AssessmentModal.tsx             # Handbook templates, earned/max, Total ⇄ Final solver, NH 49-cap
  ├── CourseNoteModal.tsx             # Lightweight per-course personal note editor
  ├── PlanCompareModal.tsx            # Side-by-side multi-plan diff modal
  ├── ShareModal.tsx                  # High-res poster export + read-only share link + privacy toggle
  ├── CloudSyncModal.tsx              # Optional Supabase auth, sync status & conflict resolution
  ├── ReplacePlaceholderModal.tsx     # 1-click placeholder-to-subject swap
  └── CustomCourseModal.tsx           # Custom subject creation (prereqs, co-reqs, anti-reqs)
data/
  └── courses.json                    # 45 active UniMelb BSc CS/Math/Breadth subjects
lib/
  ├── types.ts                        # Domain models & recursive PrerequisiteRule AST
  ├── prerequisites.ts                # AST normalization, failed-course-aware evaluation, EN/ZH format
  ├── validator.ts                    # 300-credit cap, load, prereq/coreq/antireq, CS Core & waivers
  ├── assessments.ts                  # Verified templates, Hurdle/NH 49-cap engine, reverse Final solver
  ├── wam.ts                          # Overall / L2-3 / CS Core WAM, Pass/Fail exclusion, Target WAM
  ├── wamForecast.ts                  # Multi-factor Graduation WAM forecasting engine
  ├── planDiff.ts                     # Pure multi-plan diff engine
  ├── shareLink.ts                    # UTF-8 safe base64url ?share= codec
  ├── posterExport.ts                 # Canvas 2D retina poster renderer with QR code
  ├── cloudSync.ts / supabase.ts      # Optional Supabase workspace sync & conflict helpers
  ├── storage.ts                      # V3 multi-plan localStorage + V2 migration
  ├── theme.ts / planMeta.ts / i18n.ts# Dark mode, semester pressure/notes, EN/ZH translations
  └── semesters.ts / placeholders.ts / demoPlan.ts
scripts/
  └── sync-handbook.mts               # Offline annual Handbook sync CLI
```

</details>

---

## Local Development

```bash
# Install dependencies
npm install

# Start local dev server (http://localhost:3000)
npm run dev

# Verification checks
npm test               # Run all 74 Vitest unit tests
npm run lint           # Run ESLint
npx tsc --noEmit       # Run TypeScript strict type check

# Production static export (GitHub Pages target)
GITHUB_PAGES=true NEXT_PUBLIC_SITE_URL="https://imblake-lei.github.io" npm run build

# Optional offline Handbook sync (dry run)
npm run sync:handbook -- --year=2027 --dry-run
```

> **Optional Cloud Sync in Local Dev**: The app runs completely without environment variables. To test Supabase cloud sync locally, create `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

---

## Deployment

- **GitHub Pages (Live)**: Automatically built as a static export and deployed on every push to `main` via `.github/workflows/deploy-pages.yml` → [https://imblake-lei.github.io/unimelb_gpa_tracker/](https://imblake-lei.github.io/unimelb_gpa_tracker/).
- **Vercel**: Also works out of the box with default Next.js build settings (`npm run build`).
