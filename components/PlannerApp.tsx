"use client";

import { useMemo, useState } from "react";
import type { Course, GradeStatus, PlannedCourse } from "@/lib/types";
import { getVisibleSemesters } from "@/lib/semesters";
import { calculateWamSummary } from "@/lib/wam";
import { getCourseDependencyChain, validateDegreePlan } from "@/lib/validator";
import { WamDashboard } from "./WamDashboard";
import { SemesterBoard } from "./SemesterBoard";
import { CourseCatalog } from "./CourseCatalog";

interface PlannerAppProps {
  initialCatalog: Course[];
}

export function PlannerApp({ initialCatalog }: PlannerAppProps) {
  const [plannedCourses, setPlannedCourses] = useState<PlannedCourse[]>([]);
  const [enabledOptionalSemesters, setEnabledOptionalSemesters] = useState<string[]>([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("Y1-S1");
  const [selectedCourseCode, setSelectedCourseCode] = useState<string | null>(null);
  const [allowOverload, setAllowOverload] = useState<boolean>(false);

  const visibleSemesters = useMemo(
    () => getVisibleSemesters(enabledOptionalSemesters),
    [enabledOptionalSemesters]
  );

  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of initialCatalog) {
      map.set(c.code, c);
    }
    return map;
  }, [initialCatalog]);

  const plannedCodes = useMemo(
    () => new Set(plannedCourses.map((p) => p.courseCode)),
    [plannedCourses]
  );

  const wamSummary = useMemo(
    () => calculateWamSummary(plannedCourses, initialCatalog),
    [plannedCourses, initialCatalog]
  );

  const validation = useMemo(
    () => validateDegreePlan(plannedCourses, initialCatalog, { allowOverload }),
    [plannedCourses, initialCatalog, allowOverload]
  );

  const dependencyChain = useMemo(
    () =>
      selectedCourseCode
        ? getCourseDependencyChain(selectedCourseCode, initialCatalog)
        : null,
    [selectedCourseCode, initialCatalog]
  );

  const handleToggleOptionalSemester = (semesterId: string) => {
    setEnabledOptionalSemesters((prev) => {
      const exists = prev.includes(semesterId);
      if (exists) {
        // Move any courses in the removed optional semester back to Y1-S1
        setPlannedCourses((courses) =>
          courses.map((c) =>
            c.semesterId === semesterId ? { ...c, semesterId: "Y1-S1" } : c
          )
        );
        if (selectedSemesterId === semesterId) {
          setSelectedSemesterId("Y1-S1");
        }
        return prev.filter((id) => id !== semesterId);
      }
      return [...prev, semesterId];
    });
  };

  const handleAddCourse = (courseCode: string, semesterId: string) => {
    setPlannedCourses((prev) => {
      if (prev.some((p) => p.courseCode === courseCode)) return prev;
      return [
        ...prev,
        {
          courseCode,
          semesterId,
          score: null,
          gradeStatus: "expected",
        },
      ];
    });
  };

  const handleRemoveCourse = (courseCode: string) => {
    setPlannedCourses((prev) => prev.filter((p) => p.courseCode !== courseCode));
    setSelectedCourseCode((prev) => (prev === courseCode ? null : prev));
  };

  const handleToggleSelectCourse = (courseCode: string) => {
    setSelectedCourseCode((prev) => (prev === courseCode ? null : courseCode));
  };

  const handleMoveCourse = (courseCode: string, targetSemesterId: string) => {
    setPlannedCourses((prev) =>
      prev.map((p) =>
        p.courseCode === courseCode ? { ...p, semesterId: targetSemesterId } : p
      )
    );
  };

  const handleUpdateScore = (courseCode: string, score: number | null) => {
    setPlannedCourses((prev) =>
      prev.map((p) => (p.courseCode === courseCode ? { ...p, score } : p))
    );
  };

  const handleUpdateGradeStatus = (courseCode: string, gradeStatus: GradeStatus) => {
    setPlannedCourses((prev) =>
      prev.map((p) => (p.courseCode === courseCode ? { ...p, gradeStatus } : p))
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-100/80 text-slate-900">
      <WamDashboard summary={wamSummary} validation={validation} />

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:items-start">
        <SemesterBoard
          visibleSemesters={visibleSemesters}
          enabledOptionalSemesters={enabledOptionalSemesters}
          onToggleOptionalSemester={handleToggleOptionalSemester}
          plannedCourses={plannedCourses}
          courseMap={courseMap}
          selectedSemesterId={selectedSemesterId}
          onSelectSemester={setSelectedSemesterId}
          selectedCourseCode={selectedCourseCode}
          dependencyChain={dependencyChain}
          onToggleSelectCourse={handleToggleSelectCourse}
          onClearSelectedCourse={() => setSelectedCourseCode(null)}
          allowOverload={allowOverload}
          onToggleAllowOverload={() => setAllowOverload((prev) => !prev)}
          validation={validation}
          onRemoveCourse={handleRemoveCourse}
          onMoveCourse={handleMoveCourse}
          onUpdateScore={handleUpdateScore}
          onUpdateGradeStatus={handleUpdateGradeStatus}
        />

        <CourseCatalog
          catalog={initialCatalog}
          plannedCodes={plannedCodes}
          visibleSemesters={visibleSemesters}
          selectedSemesterId={selectedSemesterId}
          onSelectSemester={setSelectedSemesterId}
          onAddCourse={handleAddCourse}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-400">
        Course offerings and prerequisites are for planning reference only — always verify
        against the official UniMelb Handbook.
      </footer>
    </div>
  );
}
