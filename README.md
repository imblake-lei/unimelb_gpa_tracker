# UniMelb BSc (CS) Course & WAM Planner

An interactive degree planning sandbox, prerequisite DAG validator, and Hurdle/WAM simulator built specifically for the University of Melbourne **Bachelor of Science (Computing and Software Systems)**.

> **Disclaimer**: Built-in course offerings, prerequisites, and assessment templates are for planning reference only — always verify against the official UniMelb Handbook.

---

## Key Features

### 1. Recursive Prerequisite & Degree Validation Engine (`lib/prerequisites.ts`, `lib/validator.ts`)
- **Boolean AST Prerequisites**: Evaluates nested `allOf` (AND), `anyOf` (OR), and `minCredits` (overall, level, or category credit thresholds) alongside backward-compatible flat lists — e.g., `(MAST10006 and MAST10007) or MAST10009`.
- **Co-requisites & Symmetric Anti-requisites**: Permits co-requisites in the same or earlier semester, and catches non-allowed subject pairs (e.g., `COMP20007` vs `COMP20003`, `MAST10008` vs `MAST10005/7`) symmetrically on both cards and proactively in the catalog.
- **Prior-Study / Coordinator Waivers**: One-click `Ignore / Waive` on prerequisite errors (e.g., skipping `MAST10005` via VCE Specialist Maths) with a reversible exemptions bar.
- **Full UniMelb BSc Credit & Load Rules**: Enforces standard (`50` / `62.5` overload) and Summer/Winter (`25` / `37.5` overload) caps, Level 1 max (`125`), Level 3 minimums (`75` total, `50` Science), and Breadth quotas (`50–75` total, `≤ 37.5` Level 1).

### 2. Per-Course Assessment Breakdown & Hurdle (`NH`) Simulator (`lib/assessments.ts`)
- **Reverse-Calculate Exam Targets**: Enter graded coursework scores to compute the exact minimum percentage needed on remaining assessments for **Pass (50)**, **H2A (75)**, and **H1 (80)** — factoring in binding Hurdle floors.
- **Automatic `NH` (Technical Fail) Detection**: Flags `NH` whenever a course's weighted total is `≥ 50%` but a Hurdle component falls below its required threshold.
- **Low-Friction Setup**: Includes 18 core CS/Math default templates, 3 one-click presets (`CS Standard`, `Math Standard`, `Project / Capstone`), and a **Paste from Handbook** text parser. Live scores sync directly back into **Projected WAM**.

### 3. WAM Dashboard, Target WAM Reverse Calculator & Multi-Plan Workspace
- **Actual vs. Projected WAM**: Credit-weighted WAM tracking with UniMelb grade bands (`H1`, `H2A`, `H2B`, `H3`, `P`, `NH`, `N`).
- **Target WAM Reverse Calculator**: Enter a graduation WAM goal (e.g., `80.0` for H1) to calculate the exact average needed across remaining ungraded credits.
- **Multi-Plan Comparison Tabs**: Create, duplicate, rename, and switch between up to 4 degree plans (e.g., *Standard 3-Year* vs *Summer Fast-Track*) with automatic `localStorage` persistence and Backup / Restore.
- **Repeatable Placeholder Slots**: Plan ahead with `Any Level 1/2/3 Breadth` and `Science Elective` slots that count toward credit rules and swap 1-click into concrete subjects later.

### 4. Interactive Dual Views: Drag & Drop Board + Prerequisite DAG Graph
- **Drag & Drop Semester Board**: Drag courses directly from the catalog into any semester or drag planned cards across semesters.
- **Interactive DAG Graph View (`components/DependencyGraphView.tsx`)**: Switch to a chronological SVG dependency graph visualizing prerequisite, co-requisite, and conflict edges with click-to-trace upstream/downstream highlighting.

### 5. Offline Annual Handbook Sync (`scripts/sync-handbook.mts`)
- Decoupled JSON catalog (`data/courses.json`, 46 high-frequency BSc CS / Math / Breadth subjects) keeping runtime 100% static and instant.
- Optional offline CLI script (`npm run sync:handbook -- --year=2026 --dry-run`) to refresh subject offerings and credits with polite rate limiting and graceful fallback.

---

## Architecture & Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack) + React 19 + TypeScript (strict)
- **Styling & Icons**: Tailwind CSS 4 + Lucide React
- **Testing**: Vitest (37 unit tests covering WAM math, Target WAM, Boolean AST prerequisites, co/anti-requisites, waivers, placeholders, Hurdle/`NH` logic, Handbook parser, and workspace persistence)

```text
app/                      # Next.js App Router entry
components/               # Interactive UI (Dashboard, SemesterBoard, DependencyGraphView,
                          # CourseCatalog, AssessmentModal, ReplacePlaceholderModal, CustomCourseModal)
data/courses.json         # Decoupled course catalog (46 UniMelb BSc CS/Math/Breadth subjects)
lib/                      # Pure, testable domain modules + Vitest suites:
  ├── types.ts            # Domain models & recursive PrerequisiteRule AST
  ├── prerequisites.ts    # AST normalization, evaluation & human-readable formatter
  ├── validator.ts        # Degree, credit load, DAG, co/anti-requisite & waiver engine
  ├── assessments.ts      # Assessment breakdown, Hurdle/NH engine & Handbook text parser
  ├── wam.ts              # Credit-weighted WAM & Target WAM reverse calculator
  ├── placeholders.ts     # Repeatable elective/breadth slot definitions
  ├── semesters.ts        # Chronological semester ordering (standard + Summer/Winter)
  ├── storage.ts          # V3 multi-plan localStorage + V2 migration & schema validation
  └── demoPlan.ts         # 1-click 300-credit valid BSc (CS) demo plan
scripts/sync-handbook.mts # Offline annual Handbook sync CLI
```

---

## Local Development

```bash
npm install
npm run dev           # Start dev server at http://localhost:3000
npm test              # Run all Vitest unit tests
npm run lint          # Run ESLint
npx tsc --noEmit      # Run TypeScript type check
npm run build         # Production static build check

# Optional offline Handbook sync (dry run)
npm run sync:handbook -- --year=2026 --dry-run
```

## Deploying to Vercel

This app is fully static with zero backend dependencies — connect the GitHub repository in [Vercel](https://vercel.com), keep the default Next.js build settings (`npm run build`), and deploy.
