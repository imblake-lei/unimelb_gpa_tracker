import coursesData from "@/data/courses.json";
import type { Course } from "@/lib/types";
import { PlannerApp } from "@/components/PlannerApp";

export default function Home() {
  return <PlannerApp initialCatalog={coursesData as Course[]} />;
}
