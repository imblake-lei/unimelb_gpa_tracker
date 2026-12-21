import json
import os

DATA_FILE = "courses.json"
TOTAL_COURSES = 24


def load_courses():
    """Load saved courses from the local JSON file, or return an empty list."""
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, "r") as f:
            return json.load(f)
    return []


def save_courses(courses):
    """Save all courses back to the local JSON file."""
    with open(DATA_FILE, "w") as f:
        json.dump(courses, f, indent=4)


def calculate_course_score(course):
    """Calculate the weighted total score for a single course."""
    total = 0
    for item in course["items"]:
        total += item["weight"] * item["score"]
    return total


def view_grades(courses):
    """Display all courses, their grading items, and the overall average."""
    if len(courses) == 0:
        print("No courses available. Please add a course first.")
        return

    total_score = 0
    print("\n--- Grade Report ---")
    for course in courses:
        print(f"\nCourse: {course['name']}")
        for item in course["items"]:
            print(f"  - {item['item_name']}: {item['score']} (weight: {item['weight']})")

        score = calculate_course_score(course)
        total_score += score
        print(f"  Course Score: {round(score, 2)}")

    overall_average = total_score / len(courses)
    print(f"\nOverall Average: {round(overall_average, 2)}")
    print("--------------------")


def add_course(courses):
    """Prompt the user to enter a new course with validated weights and scores."""
    name = input("Enter course name: ")
    new_course = {"name": name, "items": []}

    # Input grading items (weight and score)
    while True:
        item_name = input("Enter item name (or 'done' to finish): ")
        if item_name.lower() == "done":
            break

        try:
            weight = float(input("Enter item weight (0-1]: "))
            if weight <= 0 or weight > 1:
                print("Weight must be between 0 and 1. Please try again.")
                continue

            score = float(input("Enter item score (0-100): "))
            if score < 0 or score > 100:
                print("Score must be between 0 and 100. Please try again.")
                continue

            new_course["items"].append({
                "item_name": item_name,
                "weight": weight,
                "score": score,
            })

        except ValueError:
            print("Invalid input. Please enter a valid number.")

    # Check total weight == 1.0 (round avoids floating-point precision issues)
    total_weight = 0
    for item in new_course["items"]:
        total_weight += item["weight"]

    if round(total_weight, 2) == 1:
        courses.append(new_course)
        print(f"Course '{name}' added successfully!")
    else:
        print("Total weight of items must equal 1. Please try again.")


def target_simulator(courses):
    """Calculate the average score needed in remaining courses to hit a target."""
    if len(courses) == 0:
        print("No courses available. Please add a course first.")
        return
    if len(courses) >= TOTAL_COURSES:
        print(f"You have reached the maximum of {TOTAL_COURSES} courses.")
        return

    while True:
        try:
            target_score = float(input("Enter your target score (0-100): "))
            if target_score < 0 or target_score > 100:
                print("Target score must be between 0 and 100. Please try again.")
                continue
            break
        except ValueError:
            print("Invalid input. Please enter a valid number.")

    current_score = 0
    for course in courses:
        current_score += calculate_course_score(course)

    current_average = current_score / len(courses)
    remained_courses = TOTAL_COURSES - len(courses)

    required_average = (
        (target_score * TOTAL_COURSES) - len(courses) * current_average
    ) / remained_courses
    gap = target_score - current_average

    if required_average > 100:
        print("It is impossible to reach your goal.")
    elif required_average <= 0:
        print("It is already enough to reach your goal.")
    else:
        print(f"Current Average: {round(current_average, 2)}")
        print(f"Required Average: {round(required_average, 2)}")
        print(f"Gap: {round(gap, 2)}")


def main():
    """Run the main interactive GPA tracker menu."""
    courses = load_courses()

    while True:
        choice = input("\n1-View Grades / 2-Add Course / 3-Target Simulator / 4-Exit: ")

        if choice == "1":
            view_grades(courses)
        elif choice == "2":
            add_course(courses)
        elif choice == "3":
            target_simulator(courses)
        elif choice == "4":
            save_courses(courses)
            print("Bye!")
            break
        else:
            print("Invalid choice. Please try again.")


if __name__ == "__main__":
    main()
