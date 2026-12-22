import type { Course } from "./types";

/**
 * Repeatable generic placeholder slots for early degree planning.
 * They count toward total credits, level thresholds, and Breadth quotas,
 * and can be replaced 1-click with a concrete subject later.
 */
export const PLACEHOLDER_COURSES: Course[] = [
  {
    code: "BREADTH-L1",
    name: "Any Level 1 Breadth",
    credits: 12.5,
    level: 1,
    category: "Breadth",
    semesters: ["S1", "S2", "Summer", "Winter"],
    prerequisites: [],
    isPlaceholder: true,
  },
  {
    code: "BREADTH-L2",
    name: "Any Level 2 Breadth",
    credits: 12.5,
    level: 2,
    category: "Breadth",
    semesters: ["S1", "S2", "Summer", "Winter"],
    prerequisites: [],
    isPlaceholder: true,
  },
  {
    code: "BREADTH-L3",
    name: "Any Level 3 Breadth",
    credits: 12.5,
    level: 3,
    category: "Breadth",
    semesters: ["S1", "S2", "Summer", "Winter"],
    prerequisites: [],
    isPlaceholder: true,
  },
  {
    code: "SCIENCE-L1",
    name: "Any Level 1 Science Elective",
    credits: 12.5,
    level: 1,
    category: "Science",
    semesters: ["S1", "S2", "Summer", "Winter"],
    prerequisites: [],
    isPlaceholder: true,
  },
  {
    code: "SCIENCE-L2",
    name: "Any Level 2 Science Elective",
    credits: 12.5,
    level: 2,
    category: "Science",
    semesters: ["S1", "S2", "Summer", "Winter"],
    prerequisites: [],
    isPlaceholder: true,
  },
  {
    code: "SCIENCE-L3",
    name: "Any Level 3 Science Elective",
    credits: 12.5,
    level: 3,
    category: "Science",
    semesters: ["S1", "S2", "Summer", "Winter"],
    prerequisites: [],
    isPlaceholder: true,
  },
];

let placeholderCounter = 0;

export function createPlaceholderInstanceId(courseCode: string): string {
  placeholderCounter += 1;
  return `${courseCode}#${Date.now().toString(36)}-${placeholderCounter}`;
}
