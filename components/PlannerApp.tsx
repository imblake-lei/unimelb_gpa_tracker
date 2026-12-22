"use client";

import { useEffect, useMemo, useState } from "react";
import type { AssessmentItem, Course, GradeStatus, PlannedCourse } from "@/lib/types";
import { getPlannedItemKey } from "@/lib/types";
import {
  PLACEHOLDER_COURSES,
  createPlaceholderInstanceId,
} from "@/lib/placeholders";
import { getVisibleSemesters } from "@/lib/semesters";
import { calculateWamSummary } from "@/lib/wam";
import { getCourseDependencyChain, validateDegreePlan } from "@/lib/validator";
import { createDemoDegreePlan } from "@/lib/demoPlan";
import {
  loadDegreePlanFromStorage,
  parseDegreePlan,
  saveDegreePlanToStorage,
} from "@/lib/storage";
import { WamDashboard } from "./WamDashboard";
import { SemesterBoard } from "./SemesterBoard";
import { CourseCatalog } from "./CourseCatalog";
import { CustomCourseModal } from "./CustomCourseModal";
import { ReplacePlaceholderModal } from "./ReplacePlaceholderModal";
import { AssessmentModal } from "./AssessmentModal";

interface PlannerAppProps {
  initialCatalog: Course[];
}

export function PlannerApp({ initialCatalog }: PlannerAppProps) {
  const [plannedCourses, setPlannedCourses] = useState<PlannedCourse[]>([]);
  const [enabledOptionalSemesters, setEnabledOptionalSemesters] = useState<string[]>([]);
  const [customCourses, setCustomCourses] = useState<Course[]>([]);
  const [waivedCourses, setWaivedCourses] = useState<string[]>([]);
  const [waivedPrereqFor, setWaivedPrereqFor] = useState<string[]>([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("Y1-S1");
  const [selectedCourseCode, setSelectedCourseCode] = useState<string | null>(null);
  const [allowOverload, setAllowOverload] = useState<boolean>(false);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState<boolean>(false);
  const [replacingItemKey, setReplacingItemKey] = useState<string | null>(null);
  const [editingAssessmentsKey, setEditingAssessmentsKey] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  // Hydrate saved plan from localStorage on client mount (avoids SSR mismatch)
  useEffect(() => {
    const saved = loadDegreePlanFromStorage();
    if (saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPlannedCourses(saved.plannedCourses);
      setEnabledOptionalSemesters(saved.enabledOptionalSemesters);
      setAllowOverload(saved.allowOverload);
      setCustomCourses(saved.customCourses);
      setWaivedCourses(saved.waivedCourses ?? []);
      setWaivedPrereqFor(saved.waivedPrereqFor ?? []);
    }
    setIsHydrated(true);
  }, []);

  // Auto-save whenever plan state changes after hydration
  useEffect(() => {
    if (!isHydrated) return;
    saveDegreePlanToStorage({
      plannedCourses,
      enabledOptionalSemesters,
      allowOverload,
      customCourses,
      waivedCourses,
      waivedPrereqFor,
    });
  }, [
    isHydrated,
    plannedCourses,
    enabledOptionalSemesters,
    allowOverload,
    customCourses,
    waivedCourses,
    waivedPrereqFor,
  ]);

  const fullCatalog = useMemo(
    () => [...initialCatalog, ...PLACEHOLDER_COURSES, ...customCourses],
    [initialCatalog, customCourses]
  );

  const visibleSemesters = useMemo(
    () => getVisibleSemesters(enabledOptionalSemesters),
    [enabledOptionalSemesters]
  );

  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of fullCatalog) {
      map.set(c.code, c);
    }
    return map;
  }, [fullCatalog]);

  const plannedCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of plannedCourses) {
      counts.set(p.courseCode, (counts.get(p.courseCode) ?? 0) + 1);
    }
    return counts;
  }, [plannedCourses]);

  const plannedCodes = useMemo(
    () => new Set(plannedCourses.map((p) => p.courseCode)),
    [plannedCourses]
  );

  const wamSummary = useMemo(
    () => calculateWamSummary(plannedCourses, fullCatalog),
    [plannedCourses, fullCatalog]
  );

  const validation = useMemo(
    () =>
      validateDegreePlan(plannedCourses, fullCatalog, {
        allowOverload,
        waivedCourses,
        waivedPrereqFor,
      }),
    [plannedCourses, fullCatalog, allowOverload, waivedCourses, waivedPrereqFor]
  );

  const dependencyChain = useMemo(
    () =>
      selectedCourseCode
        ? getCourseDependencyChain(selectedCourseCode, fullCatalog)
        : null,
    [selectedCourseCode, fullCatalog]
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
    const course = courseMap.get(courseCode);
    const isPlaceholder = Boolean(course?.isPlaceholder);

    setPlannedCourses((prev) => {
      if (!isPlaceholder && prev.some((p) => p.courseCode === courseCode)) {
        return prev;
      }
      return [
        ...prev,
        {
          ...(isPlaceholder
            ? { id: createPlaceholderInstanceId(courseCode) }
            : {}),
          courseCode,
          semesterId,
          score: null,
          gradeStatus: "expected",
        },
      ];
    });
  };

  const handleRemoveCourse = (itemKey: string) => {
    const target = plannedCourses.find((p) => getPlannedItemKey(p) === itemKey);
    setPlannedCourses((prev) =>
      prev.filter((p) => getPlannedItemKey(p) !== itemKey)
    );
    if (target && selectedCourseCode === target.courseCode) {
      setSelectedCourseCode(null);
    }
  };

  const handleToggleSelectCourse = (courseCode: string) => {
    setSelectedCourseCode((prev) => (prev === courseCode ? null : courseCode));
  };

  const handleMoveCourse = (itemKey: string, targetSemesterId: string) => {
    setPlannedCourses((prev) =>
      prev.map((p) =>
        getPlannedItemKey(p) === itemKey
          ? { ...p, semesterId: targetSemesterId }
          : p
      )
    );
  };

  const handleUpdateScore = (itemKey: string, score: number | null) => {
    setPlannedCourses((prev) =>
      prev.map((p) => (getPlannedItemKey(p) === itemKey ? { ...p, score } : p))
    );
  };

  const handleUpdateGradeStatus = (
    itemKey: string,
    gradeStatus: GradeStatus
  ) => {
    setPlannedCourses((prev) =>
      prev.map((p) =>
        getPlannedItemKey(p) === itemKey ? { ...p, gradeStatus } : p
      )
    );
  };

  const handleReplacePlaceholder = (itemKey: string, newCourseCode: string) => {
    setPlannedCourses((prev) => {
      if (prev.some((p) => p.courseCode === newCourseCode)) {
        return prev;
      }
      return prev.map((p) => {
        if (getPlannedItemKey(p) !== itemKey) return p;
        return {
          courseCode: newCourseCode,
          semesterId: p.semesterId,
          score: p.score,
          gradeStatus: p.gradeStatus,
        };
      });
    });
    setReplacingItemKey(null);
  };

  const handleSaveAssessments = (
    itemKey: string,
    assessments: AssessmentItem[],
    syncedScore: number | null | undefined
  ) => {
    setPlannedCourses((prev) =>
      prev.map((p) => {
        if (getPlannedItemKey(p) !== itemKey) return p;
        return {
          ...p,
          assessments,
          ...(syncedScore !== undefined ? { score: syncedScore } : {}),
        };
      })
    );
    setEditingAssessmentsKey(null);
  };

  const handleWaiveCourse = (courseCode: string) => {
    setWaivedCourses((prev) =>
      prev.includes(courseCode) ? prev : [...prev, courseCode]
    );
  };

  const handleRemoveWaivedCourse = (courseCode: string) => {
    setWaivedCourses((prev) => prev.filter((c) => c !== courseCode));
  };

  const handleWaivePrereqFor = (courseCode: string) => {
    setWaivedPrereqFor((prev) =>
      prev.includes(courseCode) ? prev : [...prev, courseCode]
    );
  };

  const handleRemoveWaivedPrereqFor = (courseCode: string) => {
    setWaivedPrereqFor((prev) => prev.filter((c) => c !== courseCode));
  };

  const handleLoadDemoPlan = () => {
    if (
      plannedCourses.length > 0 &&
      !window.confirm("Replace your current plan with the 300-credit Demo Plan?")
    ) {
      return;
    }
    const demo = createDemoDegreePlan();
    setPlannedCourses(demo.plannedCourses);
    setEnabledOptionalSemesters(demo.enabledOptionalSemesters);
    setAllowOverload(demo.allowOverload);
    setWaivedCourses([]);
    setWaivedPrereqFor([]);
    setSelectedCourseCode(null);
    setSelectedSemesterId("Y1-S1");
  };

  const handleClearPlan = () => {
    if (
      plannedCourses.length === 0 &&
      enabledOptionalSemesters.length === 0 &&
      waivedCourses.length === 0 &&
      waivedPrereqFor.length === 0
    ) {
      return;
    }
    if (!window.confirm("Clear all planned courses from the board?")) {
      return;
    }
    setPlannedCourses([]);
    setEnabledOptionalSemesters([]);
    setAllowOverload(false);
    setWaivedCourses([]);
    setWaivedPrereqFor([]);
    setSelectedCourseCode(null);
    setSelectedSemesterId("Y1-S1");
  };

  const handleCreateCustomCourse = (
    course: Course,
    addToCurrentSemester: boolean
  ) => {
    setCustomCourses((prev) => [...prev, course]);
    if (addToCurrentSemester) {
      handleAddCourse(course.code, selectedSemesterId);
    }
  };

  const handleDeleteCustomCourse = (courseCode: string) => {
    setCustomCourses((prev) => prev.filter((c) => c.code !== courseCode));
    setPlannedCourses((prev) =>
      prev.filter((p) => p.courseCode !== courseCode)
    );
    setSelectedCourseCode((prev) => (prev === courseCode ? null : prev));
  };

  const handleExportJson = () => {
    const payload = {
      plannedCourses,
      enabledOptionalSemesters,
      allowOverload,
      customCourses,
      waivedCourses,
      waivedPrereqFor,
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement("a");
    link.href = url;
    link.download = `unimelb-bsc-plan-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusNotice({
      type: "success",
      text: `Backup saved (${plannedCourses.length} courses).`,
    });
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const raw: unknown = JSON.parse(text);
      const parsed = parseDegreePlan(raw);
      if (!parsed) {
        setStatusNotice({
          type: "error",
          text: "Invalid backup file: missing expected degree plan data.",
        });
        return;
      }

      setPlannedCourses(parsed.plannedCourses);
      setEnabledOptionalSemesters(parsed.enabledOptionalSemesters);
      setAllowOverload(parsed.allowOverload);
      setCustomCourses(parsed.customCourses);
      setWaivedCourses(parsed.waivedCourses ?? []);
      setWaivedPrereqFor(parsed.waivedPrereqFor ?? []);
      setSelectedCourseCode(null);
      setSelectedSemesterId("Y1-S1");
      setStatusNotice({
        type: "success",
        text: `Restored ${parsed.plannedCourses.length} courses${
          parsed.customCourses.length > 0
            ? ` and ${parsed.customCourses.length} custom course(s)`
            : ""
        } from ${file.name}.`,
      });
    } catch {
      setStatusNotice({
        type: "error",
        text: "Could not read backup file. Please choose a valid plan backup.",
      });
    }
  };

  const existingCatalogCodes = useMemo(
    () => new Set(fullCatalog.map((c) => c.code)),
    [fullCatalog]
  );

  const selectedSemesterLabel =
    visibleSemesters.find((s) => s.id === selectedSemesterId)?.label ??
    "Year 1 · Sem 1";

  return (
    <div className="flex min-h-screen flex-col bg-slate-100/80 text-slate-900">
      <WamDashboard
        summary={wamSummary}
        validation={validation}
        hasPlannedCourses={plannedCourses.length > 0}
        onLoadDemoPlan={handleLoadDemoPlan}
        onClearPlan={handleClearPlan}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        statusNotice={statusNotice}
        onDismissNotice={() => setStatusNotice(null)}
      />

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
          waivedCourses={waivedCourses}
          waivedPrereqFor={waivedPrereqFor}
          onWaiveCourse={handleWaiveCourse}
          onRemoveWaivedCourse={handleRemoveWaivedCourse}
          onWaivePrereqFor={handleWaivePrereqFor}
          onRemoveWaivedPrereqFor={handleRemoveWaivedPrereqFor}
          validation={validation}
          onRemoveCourse={handleRemoveCourse}
          onMoveCourse={handleMoveCourse}
          onUpdateScore={handleUpdateScore}
          onUpdateGradeStatus={handleUpdateGradeStatus}
          onOpenReplacePlaceholder={(itemKey) => setReplacingItemKey(itemKey)}
          onOpenAssessments={(itemKey) => setEditingAssessmentsKey(itemKey)}
        />

        <CourseCatalog
          catalog={fullCatalog}
          plannedCodes={plannedCodes}
          plannedCounts={plannedCounts}
          visibleSemesters={visibleSemesters}
          selectedSemesterId={selectedSemesterId}
          onSelectSemester={setSelectedSemesterId}
          onAddCourse={handleAddCourse}
          onOpenCustomCourseModal={() => setIsCustomModalOpen(true)}
          onDeleteCustomCourse={handleDeleteCustomCourse}
        />
      </main>

      {isCustomModalOpen && (
        <CustomCourseModal
          existingCodes={existingCatalogCodes}
          selectedSemesterLabel={selectedSemesterLabel}
          onClose={() => setIsCustomModalOpen(false)}
          onCreateCourse={handleCreateCustomCourse}
        />
      )}

      {replacingItemKey &&
        (() => {
          const item = plannedCourses.find(
            (p) => getPlannedItemKey(p) === replacingItemKey
          );
          const placeholderCourse = item
            ? courseMap.get(item.courseCode)
            : undefined;
          if (!item || !placeholderCourse) return null;
          const semLabel =
            visibleSemesters.find((s) => s.id === item.semesterId)?.label ??
            item.semesterId;
          return (
            <ReplacePlaceholderModal
              placeholderCourse={placeholderCourse}
              semesterLabel={semLabel}
              catalog={fullCatalog}
              plannedCodes={plannedCodes}
              onReplace={(newCode) =>
                handleReplacePlaceholder(replacingItemKey, newCode)
              }
              onClose={() => setReplacingItemKey(null)}
            />
          );
        })()}

      {editingAssessmentsKey &&
        (() => {
          const item = plannedCourses.find(
            (p) => getPlannedItemKey(p) === editingAssessmentsKey
          );
          const course = item ? courseMap.get(item.courseCode) : undefined;
          if (!item || !course) return null;
          const semLabel =
            visibleSemesters.find((s) => s.id === item.semesterId)?.label ??
            item.semesterId;
          return (
            <AssessmentModal
              course={course}
              semesterLabel={semLabel}
              initialAssessments={item.assessments}
              onSave={(assessments, syncedScore) =>
                handleSaveAssessments(
                  editingAssessmentsKey,
                  assessments,
                  syncedScore
                )
              }
              onClose={() => setEditingAssessmentsKey(null)}
            />
          );
        })()}

      <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-400">
        Course offerings and prerequisites are for planning reference only — always verify
        against the official UniMelb Handbook.
      </footer>
    </div>
  );
}
