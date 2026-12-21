from __future__ import annotations

import json
import math
import uuid
import webview

import core
import storage


def _msg(lang: str, en: str, zh: str) -> str:
    return zh if lang == "zh" else en


def _parse_number(value, field_name: str, lang: str = "en") -> float:
    try:
        num = float(value)
    except (TypeError, ValueError):
        raise ValueError(_msg(lang, f"Enter a valid number for {field_name}.", f"请为「{field_name}」输入有效数字。"))
    if math.isnan(num) or math.isinf(num):
        raise ValueError(_msg(lang, f"Enter a valid number for {field_name}.", f"请为「{field_name}」输入有效数字。"))
    return num


class Api:
    """Bridge exposed to the frontend JavaScript via pywebview."""

    def get_dashboard(self) -> dict:
        state = storage.load_state()
        courses = state["courses"]
        settings = state["settings"]

        wam = core.calculate_wam(courses)
        grouped = core.group_by_semester(courses)

        enriched_semesters = []
        completed_count = 0
        in_progress_count = 0
        used_credits = 0.0

        for sem, sem_data in grouped.items():
            enriched_courses = []
            for c in sem_data["courses"]:
                stats = core.calculate_course_stats(c)
                if stats["status"] == "Completed":
                    completed_count += 1
                elif stats["status"] == "In-Progress":
                    in_progress_count += 1
                if stats["score"] is not None:
                    used_credits += float(c.get("credit", core.DEFAULT_CREDIT))
                enriched_courses.append({**c, "stats": stats})

            enriched_semesters.append({
                "semester": sem,
                "wam": sem_data["wam"],
                "grade": core.get_unimelb_grade(sem_data["wam"]),
                "courses": enriched_courses,
            })

        return {
            "summary": {
                "wam": wam,
                "grade": core.get_unimelb_grade(wam),
                "total_courses": len(courses),
                "completed_courses": completed_count,
                "in_progress_courses": in_progress_count,
                "used_credits": round(used_credits, 2),
                "total_degree_credits": settings["total_credits"],
                "grade_distribution": core.get_grade_distribution(courses),
            },
            "settings": settings,
            "semester_options": core.SEMESTER_ORDER,
            "semesters": enriched_semesters,
        }

    def save_course(self, course_data: dict) -> dict:
        state = storage.load_state()
        courses = state["courses"]
        settings = state["settings"]
        lang = settings.get("language", "en")

        name = str(course_data.get("name", "")).strip()
        if not name:
            raise ValueError(_msg(lang, "Course name is required.", "请输入课程名称。"))

        semester = str(course_data.get("semester", "Y1S1")).strip() or "Y1S1"
        credit = _parse_number(course_data.get("credit"), _msg(lang, "Credits", "学分"), lang)
        if credit < 0 or credit > 100:
            raise ValueError(_msg(lang, "Credits must be between 0 and 100.", "学分必须在 0 到 100 之间。"))

        raw_final = course_data.get("final_score")
        final_score = None
        if raw_final is not None and str(raw_final).strip() != "":
            final_score = _parse_number(raw_final, _msg(lang, "Course Score", "课程总分"), lang)
            if final_score < 0 or final_score > 100:
                raise ValueError(_msg(lang, "Course score must be between 0 and 100.", "课程总分必须在 0 到 100 之间。"))
            final_score = round(final_score, 2)

        items = []
        for idx, raw_item in enumerate(course_data.get("items", []), start=1):
            item_name = str(raw_item.get("item_name", "")).strip()
            w_raw = raw_item.get("weight")
            s_raw = raw_item.get("score")
            m_raw = raw_item.get("max_score")
            if (
                not item_name
                and (w_raw is None or w_raw == "")
                and (s_raw is None or s_raw == "")
                and (m_raw is None or m_raw == "")
            ):
                continue
            if not item_name:
                raise ValueError(_msg(lang, f"Assessment #{idx} needs a name.", f"第 {idx} 个评分项缺少名称。"))

            weight = _parse_number(w_raw, _msg(lang, f"'{item_name}' weight", f"{item_name} 的权重"), lang)
            score = _parse_number(s_raw, _msg(lang, f"'{item_name}' score", f"{item_name} 的分数"), lang)
            if m_raw is None or str(m_raw).strip() == "":
                max_score = 100.0
            else:
                max_score = _parse_number(m_raw, _msg(lang, f"'{item_name}' max score", f"{item_name} 的满分"), lang)

            if weight <= 0 or weight > 1.0001:
                raise ValueError(_msg(lang, f"Weight for '{item_name}' must be between 1% and 100%.", f"「{item_name}」的权重必须在 1% 到 100% 之间。"))
            if max_score <= 0:
                raise ValueError(_msg(lang, f"Max score for '{item_name}' must be greater than 0.", f"「{item_name}」的满分必须大于 0。"))
            if score < 0 or score > max_score:
                max_disp = int(max_score) if max_score.is_integer() else round(max_score, 2)
                raise ValueError(_msg(lang, f"Score for '{item_name}' must be between 0 and {max_disp}.", f"「{item_name}」的分数必须在 0 到 {max_disp} 之间。"))

            items.append({
                "item_name": item_name,
                "weight": round(weight, 4),
                "score": round(score, 2),
                "max_score": round(max_score, 2),
            })

        total_weight = round(sum(i["weight"] for i in items), 4)
        if total_weight > 1.0001:
            pct = round(total_weight * 100, 1)
            raise ValueError(_msg(lang, f"Total weight ({pct}%) exceeds 100%.", f"评分项总权重（{pct}%）超过了 100%。"))

        if final_score is not None and total_weight > 0:
            remaining_weight = round(1.0 - total_weight, 4)
            if remaining_weight > 0.0001:
                weighted_sum = sum(i["weight"] * core.item_percentage_score(i) for i in items)
                deduced_final = round((final_score - weighted_sum) / remaining_weight, 2)
                if deduced_final < 0 or deduced_final > 100:
                    raise ValueError(
                        _msg(
                            lang,
                            f"Inferred Final ({deduced_final}/100) must be between 0 and 100. Check Course Mark or assessments.",
                            f"推算的期末分数（{deduced_final}/100）超出了 0–100 范围，请检查课程总分或平时分。",
                        )
                    )

        course_id = course_data.get("id") or f"c_{uuid.uuid4().hex[:8]}"
        new_course = {
            "id": course_id,
            "name": name,
            "semester": semester,
            "credit": round(credit, 2),
            "final_score": final_score,
            "items": items,
        }

        existing_idx = next((i for i, c in enumerate(courses) if c["id"] == course_id), None)
        if existing_idx is not None:
            courses[existing_idx] = new_course
        else:
            courses.append(new_course)

        storage.save_state(courses, settings)
        return self.get_dashboard()

    def delete_course(self, course_id: str) -> dict:
        state = storage.load_state()
        courses = [c for c in state["courses"] if c["id"] != course_id]
        storage.save_state(courses, state["settings"])
        return self.get_dashboard()

    def update_settings(self, target_wam: float, total_credits: float) -> dict:
        state = storage.load_state()
        lang = state["settings"].get("language", "en")
        new_settings = {
            **state["settings"],
            "target_wam": _parse_number(target_wam, _msg(lang, "Target WAM", "目标 WAM"), lang),
            "total_credits": _parse_number(total_credits, _msg(lang, "Total Credits", "学位总学分"), lang),
        }
        storage.save_state(state["courses"], new_settings)
        return self.get_dashboard()

    def set_language(self, language: str) -> dict:
        state = storage.load_state()
        new_settings = {
            **state["settings"],
            "language": language,
        }
        storage.save_state(state["courses"], new_settings)
        return self.get_dashboard()

    def set_theme(self, theme: str) -> dict:
        state = storage.load_state()
        new_settings = {
            **state["settings"],
            "theme": theme,
        }
        storage.save_state(state["courses"], new_settings)
        return self.get_dashboard()

    def simulate_global(self, target_wam: float, total_credits: float) -> dict:
        state = storage.load_state()
        t_wam = _parse_number(target_wam, "Target WAM")
        t_credits = _parse_number(total_credits, "Total Credits")
        return core.simulate_global_target(state["courses"], t_wam, t_credits)

    def simulate_course(self, course_id: str, target_score: float) -> dict:
        state = storage.load_state()
        t_score = _parse_number(target_score, "Target Score")
        course = next((c for c in state["courses"] if c["id"] == course_id), None)
        if not course:
            return {"status": "not_found"}
        return core.simulate_course_target(course, t_score)

    def export_backup(self) -> dict:
        if not webview.windows:
            return {"ok": False}
        result = webview.windows[0].create_file_dialog(
            webview.FileDialog.SAVE,
            save_filename="unimelb-wam-backup.json",
            file_types=("JSON Files (*.json)",),
        )
        if not result:
            return {"ok": False, "cancelled": True}

        target_path = result[0] if isinstance(result, (list, tuple)) else str(result)
        state = storage.load_state()
        with open(target_path, "w", encoding="utf-8") as f:
            json.dump(state, f, indent=2, ensure_ascii=False)
        return {"ok": True, "path": target_path}

    def import_backup(self) -> dict:
        if not webview.windows:
            return {"ok": False}
        result = webview.windows[0].create_file_dialog(
            webview.FileDialog.OPEN,
            allow_multiple=False,
            file_types=("JSON Files (*.json)",),
        )
        if not result:
            return {"ok": False, "cancelled": True}

        source_path = result[0] if isinstance(result, (list, tuple)) else str(result)
        with open(source_path, "r", encoding="utf-8") as f:
            raw = json.load(f)

        if isinstance(raw, list):
            courses = [storage.normalize_course(c) for c in raw]
            settings = storage.load_state()["settings"]
        elif isinstance(raw, dict) and isinstance(raw.get("courses"), list):
            courses = [storage.normalize_course(c) for c in raw["courses"]]
            current_settings = storage.load_state()["settings"]
            imported_settings = raw.get("settings")
            settings = {**current_settings, **imported_settings} if isinstance(imported_settings, dict) else current_settings
        else:
            lang = storage.load_state()["settings"].get("language", "en")
            raise ValueError(_msg(lang, "Invalid backup file format.", "备份文件格式无效。"))

        storage.save_state(courses, settings)
        return {"ok": True, "dashboard": self.get_dashboard()}


def main() -> None:
    web_entry = storage.get_resource_path("web/index.html")
    print("Starting UniMelb WAM Tracker...", flush=True)
    webview.create_window(
        "UniMelb WAM",
        web_entry,
        js_api=Api(),
        width=1080,
        height=760,
        min_size=(840, 600),
    )
    webview.start()


if __name__ == "__main__":
    main()
