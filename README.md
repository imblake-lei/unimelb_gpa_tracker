# UniMelb WAM Tracker

A lightweight, offline-first macOS desktop application built specifically for University of Melbourne students to track WAM (Weighted Average Mark), monitor in-progress courses in real time, and simulate degree and single-course score targets.

## Features

- **UniMelb WAM & Grade Bands**: Credit-weighted WAM calculation with official University of Melbourne grade classifications (`H1`, `H2A`, `H2B`, `H3`, `P`, `N`), including support for `0`-credit courses.
- **Live In-Progress Tracking**: Partially graded courses (`0 < weight < 100%`) are normalized in real time so your current performance immediately reflects in both semester and cumulative WAM.
- **Dual-Mode Target Simulator**:
  - **Degree Simulator**: Calculates the required average across remaining degree credits to reach a target WAM (e.g., `H1 · 80`).
  - **Course Simulator**: Calculates the exact score needed on remaining assessments to hit a target mark in any active course.
- **Visual Analytics**: Offline inline SVG semester trend chart with a target WAM reference line, degree credit progress bar, and color-coded grade distribution bar.
- **Bilingual UI (`EN` / `中文`)**: Instant one-click switching between English and Chinese via a lightweight localization pack (`web/i18n.js`), persisted across launches.
- **Local-First & Safe Storage**: Atomic JSON persistence (`os.replace`) in `~/Library/Application Support/MyGPATracker/data.json`, plus native macOS Save/Open dialogs for JSON backup and restore.
- **Native macOS Experience**: Follows system Light/Dark mode automatically, supports keyboard shortcuts (`Cmd+N`, `Cmd+S`, `Cmd+Enter`, `Esc`), and packages into a standalone double-clickable `UniMelb WAM.app`.

## Architecture

```text
my_gpa_tracker/
├── core.py          # Pure Python WAM engine, grading bands, semester grouping, simulators
├── storage.py       # Atomic local persistence, v1.0 migration, PyInstaller path resolution
├── app.py           # pywebview native window host & JS <-> Python API bridge
├── web/
│   ├── index.html   # Offline frontend layout
│   ├── styles.css   # Apple-inspired minimal UI with automatic Light/Dark mode
│   ├── i18n.js      # English & Chinese localization pack
│   └── app.js       # Dashboard rendering, SVG trend chart, modal CRUD, simulators
├── assets/
│   └── AppIcon.icns # macOS application icon
└── main.py          # Legacy v1.0 CLI version
```

## Quick Start (Development)

Requires **Python 3.9+** on macOS:

```bash
python3 -m venv venv
./venv/bin/pip install pywebview
./venv/bin/python3 app.py
```

## Build macOS `.app` Bundle

Package into a standalone `dist/UniMelb WAM.app` (can be dragged into `/Applications` and pinned to the Dock):

```bash
./venv/bin/pip install pyinstaller
./venv/bin/pyinstaller \
  --windowed \
  --name "UniMelb WAM" \
  --icon "assets/AppIcon.icns" \
  --add-data "web:web" \
  --osx-bundle-identifier "com.blakelei.unimelbwam" \
  --noconfirm \
  --clean \
  app.py
```

## Legacy CLI (v1.0)

The original command-line prototype is preserved in `main.py`:

```bash
python3 main.py
```
