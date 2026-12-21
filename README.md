# UniMelb BSc (CS) Course & WAM Planner (V2)

An interactive web planner for the University of Melbourne **Bachelor of Science (Computing and Software Systems)** degree. Plan subjects across semesters, track credit requirements, validate prerequisites, and project WAM.

> **Status**: Active work-in-progress (MVP / V2 baseline complete; further features planned).
>
> **Disclaimer**: Built-in course offerings and prerequisites are for planning reference only — always verify against the official UniMelb Handbook.

## Current Features

- **WAM & Credit Dashboard**: Tracks credit-weighted **Actual WAM** vs. **Projected WAM** (with UniMelb grade bands `H1`–`N`) and total/category/level credit progress.
- **Interactive Semester Board**: 6 standard semesters (`Year 1 · Sem 1` to `Year 3 · Sem 2`) plus toggleable `Summer` / `Winter` terms, inline score entry, `Actual` / `Expected` toggle, and cross-semester moves.
- **Rule Validation Engine (`lib/validator.ts`)**:
  - Semester credit load limits (standard `50` pts / `62.5` pts with Overload; Summer & Winter `25` pts / `37.5` pts with Overload)
  - Prerequisite ordering check (DAG)
  - Typical term offering check
  - Level credit thresholds (`Level 1 ≤ 125`, `Level 3 ≥ 75` with `≥ 50` Science)
  - Breadth quota (`50–75` total, `Level 1 Breadth ≤ 37.5`)
- **Prerequisite & Unlocks Highlighting**: Click any planned course card to highlight its upstream prerequisites and downstream unlocked courses.
- **Catalog & Local Persistence**:
  - 32 built-in BSc (CS) / Math / Breadth courses (`data/courses.json`) with search and category/level filters
  - Custom course creation (supports custom credits, terms, and prerequisites)
  - `localStorage` auto-save, one-click **Load Demo Plan**, and **Backup / Restore** file support

## Tech Stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling & Icons**: Tailwind CSS 4 + Lucide React
- **Testing**: Vitest (`lib/wam.test.ts`, `lib/validator.test.ts`, `lib/demoPlan.test.ts`)

## Project Structure

```text
app/               # Next.js App Router entry
components/        # Interactive UI (Dashboard, SemesterBoard, CourseCatalog, CustomCourseModal)
data/courses.json  # Decoupled built-in course catalog
lib/               # Pure logic modules (types, semesters, wam, validator, storage, demoPlan) + unit tests
```

## Local Development

```bash
npm install
npm run dev       # Start dev server at http://localhost:3000
npm test          # Run Vitest unit tests
npm run lint      # Run ESLint
npx tsc --noEmit  # TypeScript check
npm run build     # Production build check
```
