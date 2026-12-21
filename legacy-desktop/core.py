from __future__ import annotations

TOTAL_COURSES = 24
DEFAULT_CREDIT = 12.5
DEFAULT_TOTAL_CREDITS = TOTAL_COURSES * DEFAULT_CREDIT

SEMESTER_ORDER = [
    "Y1S1", "Y1W", "Y1S2", "Y1Sum",
    "Y2S1", "Y2W", "Y2S2", "Y2Sum",
    "Y3S1", "Y3W", "Y3S2", "Y3Sum",
    "Y4S1", "Y4W", "Y4S2", "Y4Sum",
]

GRADE_BANDS = ("H1", "H2A", "H2B", "H3", "P", "N")


def semester_sort_key(sem: str) -> tuple[int, str]:
    if sem in SEMESTER_ORDER:
        return (SEMESTER_ORDER.index(sem), sem)
    return (len(SEMESTER_ORDER), sem)


def get_unimelb_grade(score: float | None) -> str:
    """Return the UniMelb grade label for a 0-100 score."""
    if score is None:
        return "N/A"
    if score >= 80:
        return "H1"
    if score >= 75:
        return "H2A"
    if score >= 70:
        return "H2B"
    if score >= 65:
        return "H3"
    if score >= 50:
        return "P"
    return "N"


def item_percentage_score(item: dict) -> float:
    """Convert an assessment's raw score/max_score into a 0-100 percentage."""
    score = float(item["score"])
    max_score = float(item.get("max_score", 100.0))
    if max_score <= 0:
        max_score = 100.0
    return (score / max_score) * 100.0


def calculate_course_stats(course: dict) -> dict:
    """Calculate current score, graded weight, status, and optional inferred Final score.

    If `final_score` (the official overall course mark) is provided, the course is
    marked Completed with that score, and any remaining ungraded weight (0 < weight < 1)
    is used to automatically deduce the implied Final exam mark.
    Otherwise, in-progress courses (0 < total_weight < 1.0) are normalized by
    total_weight so their current performance is tracked live in WAM.
    """
    items = course.get("items", [])
    total_weight = round(sum(float(item["weight"]) for item in items), 4)
    weighted_sum = sum(float(item["weight"]) * item_percentage_score(item) for item in items)

    raw_final = course.get("final_score")
    final_score = float(raw_final) if raw_final is not None else None
    inferred_final = None

    if final_score is not None:
        current_score = round(final_score, 2)
        status = "Completed"
        remaining_weight = round(1.0 - total_weight, 4)
        if total_weight > 0 and remaining_weight > 0.0001:
            deduced = (final_score - weighted_sum) / remaining_weight
            inferred_final = {
                "weight": remaining_weight,
                "score": round(deduced, 2),
            }
        effective_weight = 1.0
    elif total_weight <= 0:
        current_score = None
        status = "Planned"
        effective_weight = 0.0
    else:
        current_score = round(weighted_sum / total_weight, 2)
        status = "Completed" if total_weight >= 0.9999 else "In-Progress"
        effective_weight = round(total_weight, 4)

    return {
        "score": current_score,
        "graded_weight": effective_weight,
        "status": status,
        "grade": get_unimelb_grade(current_score),
        "inferred_final": inferred_final,
    }


def calculate_wam(courses: list[dict]) -> float | None:
    """Calculate credit-weighted WAM across all courses that have graded items."""
    total_weighted_score = 0.0
    total_credits = 0.0

    for course in courses:
        stats = calculate_course_stats(course)
        if stats["score"] is None:
            continue
        credit = float(course.get("credit", DEFAULT_CREDIT))
        total_weighted_score += stats["score"] * credit
        total_credits += credit

    if total_credits <= 0:
        return None
    return round(total_weighted_score / total_credits, 2)


def group_by_semester(courses: list[dict]) -> dict[str, dict]:
    """Group courses by semester and compute each semester's WAM."""
    grouped: dict[str, list[dict]] = {}
    for course in courses:
        sem = course.get("semester") or "Y1S1"
        grouped.setdefault(sem, []).append(course)

    result = {}
    for sem in sorted(grouped.keys(), key=semester_sort_key):
        sem_courses = grouped[sem]
        result[sem] = {
            "wam": calculate_wam(sem_courses),
            "courses": sem_courses,
        }
    return result


def get_grade_distribution(courses: list[dict]) -> dict[str, int]:
    """Count graded courses in each UniMelb grade band."""
    dist = {band: 0 for band in GRADE_BANDS}
    for course in courses:
        grade = calculate_course_stats(course)["grade"]
        if grade in dist:
            dist[grade] += 1
    return dist


def simulate_global_target(
    courses: list[dict],
    target_wam: float,
    total_credits: float = DEFAULT_TOTAL_CREDITS,
) -> dict:
    """Calculate the average score needed in remaining credits to reach target_wam."""
    current_wam = calculate_wam(courses)
    if current_wam is None:
        return {
            "status": "no_courses",
            "current_wam": None,
            "required_avg": round(target_wam, 2),
            "remaining_credits": round(total_credits, 2),
        }

    used_credits = sum(
        float(course.get("credit", DEFAULT_CREDIT))
        for course in courses
        if calculate_course_stats(course)["score"] is not None
    )
    remaining_credits = round(total_credits - used_credits, 2)
    if remaining_credits <= 0:
        return {
            "status": "no_remaining",
            "current_wam": current_wam,
            "required_avg": None,
            "gap": round(target_wam - current_wam, 2),
            "remaining_credits": 0.0,
        }

    required_avg = (target_wam * total_credits - current_wam * used_credits) / remaining_credits
    if required_avg > 100:
        status = "impossible"
    elif required_avg <= 0:
        status = "already_reached"
    else:
        status = "feasible"

    return {
        "status": status,
        "current_wam": current_wam,
        "required_avg": round(required_avg, 2),
        "gap": round(target_wam - current_wam, 2),
        "remaining_credits": remaining_credits,
    }


def simulate_course_target(course: dict, target_score: float) -> dict:
    """Calculate the score needed on remaining weight to reach target_score."""
    if course.get("final_score") is not None:
        return {"status": "already_completed", "required_score": None, "remaining_weight": 0.0}

    items = course.get("items", [])
    graded_weight = round(sum(float(item["weight"]) for item in items), 4)
    weighted_sum = sum(float(item["weight"]) * item_percentage_score(item) for item in items)
    remaining_weight = round(1.0 - graded_weight, 4)

    if remaining_weight <= 0.0001:
        return {"status": "already_completed", "required_score": None, "remaining_weight": 0.0}

    required_score = (target_score - weighted_sum) / remaining_weight
    if required_score > 100:
        status = "impossible"
    elif required_score <= 0:
        status = "already_reached"
    else:
        status = "feasible"

    return {
        "status": status,
        "remaining_weight": round(remaining_weight, 4),
        "required_score": round(required_score, 2),
    }
