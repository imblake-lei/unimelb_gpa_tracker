# My GPA Tracker

A lightweight command-line tool built with Python to track university course grades, calculate your overall average, and simulate target scores for remaining courses.

## Features

- **View Grades & Overall Average**: Displays each course's grading breakdown, weighted course score, and overall average across all recorded courses.
- **Add Course with Validation**: Supports adding custom grading items (e.g., Homework, Midterm, Final) with input validation for item weights `(0, 1]`, scores `[0, 100]`, and total course weight (`1.0`).
- **Target Score Simulator**: Calculates the required average score across remaining courses (based on a 24-course degree total) to reach your target overall average, along with the current gap.
- **Local Persistence**: Automatically loads saved courses from `courses.json` on startup and saves updates on exit.

## How to Run

Make sure you have **Python 3** installed, then run the following command in the project directory:

```bash
python3 main.py
```

## Data Structure

Courses are stored in `courses.json` as a list of course objects:

```json
[
    {
        "name": "Linear Algebra",
        "items": [
            {
                "item_name": "Final",
                "weight": 0.6,
                "score": 80
            },
            {
                "item_name": "Midterm",
                "weight": 0.25,
                "score": 90
            },
            {
                "item_name": "Homework",
                "weight": 0.15,
                "score": 100
            }
        ]
    }
]
```
