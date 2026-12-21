from __future__ import annotations

import json
import os
import sys
import uuid

import core

APP_DATA_DIR = os.path.expanduser("~/Library/Application Support/MyGPATracker")
DATA_FILE = os.path.join(APP_DATA_DIR, "data.json")
LEGACY_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "courses.json")

DEFAULT_SETTINGS = {
    "target_wam": 80.0,
    "total_credits": core.DEFAULT_TOTAL_CREDITS,
    "language": "en",
    "theme": "system",
}

SUPPORTED_LANGUAGES = ("en", "zh")
SUPPORTED_THEMES = ("system", "light", "dark")


def get_resource_path(rel_path: str) -> str:
    """Resolve bundled asset paths for both dev mode and PyInstaller .app bundles."""
    base = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, rel_path)


def normalize_course(course: dict) -> dict:
    """Ensure a course dictionary has all v2.0 required fields with clean types."""
    items = []
    for item in course.get("items", []):
        name = str(item.get("item_name", "")).strip()
        if not name:
            continue
        raw_max = item.get("max_score", 100.0)
        max_score = round(float(raw_max), 2) if raw_max not in (None, "") else 100.0
        if max_score <= 0:
            max_score = 100.0
        items.append({
            "item_name": name,
            "weight": round(float(item["weight"]), 4),
            "score": round(float(item["score"]), 2),
            "max_score": max_score,
        })

    raw_final = course.get("final_score")
    final_score = None
    if raw_final is not None and raw_final != "":
        final_score = max(0.0, min(100.0, round(float(raw_final), 2)))

    return {
        "id": str(course.get("id") or f"c_{uuid.uuid4().hex[:8]}"),
        "name": str(course.get("name", "Untitled")).strip() or "Untitled",
        "semester": str(course.get("semester", "Y1S1")).strip() or "Y1S1",
        "credit": max(0.0, float(course.get("credit", core.DEFAULT_CREDIT))),
        "final_score": final_score,
        "items": items,
    }


def _normalize_settings(raw: dict | None) -> dict:
    raw = raw if isinstance(raw, dict) else {}
    target_wam = float(raw.get("target_wam", DEFAULT_SETTINGS["target_wam"]))
    total_credits = float(raw.get("total_credits", DEFAULT_SETTINGS["total_credits"]))
    language = str(raw.get("language", DEFAULT_SETTINGS["language"])).strip().lower()
    if language not in SUPPORTED_LANGUAGES:
        language = DEFAULT_SETTINGS["language"]
    theme = str(raw.get("theme", DEFAULT_SETTINGS["theme"])).strip().lower()
    if theme not in SUPPORTED_THEMES:
        theme = DEFAULT_SETTINGS["theme"]
    return {
        "target_wam": max(0.0, min(100.0, round(target_wam, 2))),
        "total_credits": max(12.5, round(total_credits, 2)),
        "language": language,
        "theme": theme,
    }


def load_state() -> dict:
    """Load courses and settings, seamlessly migrating legacy list formats."""
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            raw = json.load(f)
        if isinstance(raw, list):
            return {
                "courses": [normalize_course(c) for c in raw],
                "settings": dict(DEFAULT_SETTINGS),
            }
        return {
            "courses": [normalize_course(c) for c in raw.get("courses", [])],
            "settings": _normalize_settings(raw.get("settings")),
        }

    if os.path.exists(LEGACY_FILE):
        with open(LEGACY_FILE, "r", encoding="utf-8") as f:
            raw_list = json.load(f)
        state = {
            "courses": [normalize_course(c) for c in raw_list],
            "settings": dict(DEFAULT_SETTINGS),
        }
        save_state(state["courses"], state["settings"])
        return state

    return {"courses": [], "settings": dict(DEFAULT_SETTINGS)}


def save_state(courses: list[dict], settings: dict | None = None) -> None:
    """Atomically write courses and settings to Application Support."""
    os.makedirs(APP_DATA_DIR, exist_ok=True)
    payload = {
        "courses": [normalize_course(c) for c in courses],
        "settings": _normalize_settings(settings),
    }
    tmp_file = f"{DATA_FILE}.tmp"
    with open(tmp_file, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)
    os.replace(tmp_file, DATA_FILE)
