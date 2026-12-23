"use client";

import { useEffect, useMemo, useState } from "react";
import {
  LayoutGrid,
  GitBranch,
  Plus,
  Copy,
  X,
  Pencil,
  Check,
  Search,
} from "lucide-react";
import type {
  AssessmentItem,
  Course,
  DegreePlan,
  GradeStatus,
  MultiPlanWorkspace,
  NamedDegreePlan,
} from "@/lib/types";
import { getPlannedItemKey } from "@/lib/types";
import {
  PLACEHOLDER_COURSES,
  createPlaceholderInstanceId,
} from "@/lib/placeholders";
import { getVisibleSemesters } from "@/lib/semesters";
import { calculateWamSummary } from "@/lib/wam";
import {
  calculateWamForecast,
  type ForecastScenario,
} from "@/lib/wamForecast";
import {
  VALIDATION_RULES,
  getCourseDependencyChain,
  validateDegreePlan,
} from "@/lib/validator";
import { createDemoDegreePlan } from "@/lib/demoPlan";
import {
  EMPTY_DEGREE_PLAN,
  createDefaultWorkspace,
  loadWorkspaceFromStorage,
  parseWorkspace,
  saveWorkspaceToStorage,
} from "@/lib/storage";
import {
  UI_TEXT,
  loadLocaleFromStorage,
  saveLocaleToStorage,
  type Locale,
} from "@/lib/i18n";
import { WamDashboard } from "./WamDashboard";
import { SemesterBoard } from "./SemesterBoard";
import { DependencyGraphView } from "./DependencyGraphView";
import { CourseCatalog } from "./CourseCatalog";
import { CustomCourseModal } from "./CustomCourseModal";
import { ReplacePlaceholderModal } from "./ReplacePlaceholderModal";
import { AssessmentModal } from "./AssessmentModal";
import { WamForecastModal } from "./WamForecastModal";

interface PlannerAppProps {
  initialCatalog: Course[];
}

const MAX_PLANS = 4;

export function PlannerApp({ initialCatalog }: PlannerAppProps) {
  const [workspace, setWorkspace] = useState<MultiPlanWorkspace>(() =>
    createDefaultWorkspace()
  );
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("Y1-S1");
  const [selectedCourseCode, setSelectedCourseCode] = useState<string | null>(
    null
  );
  const [viewMode, setViewMode] = useState<"board" | "graph">("board");
  const [isCatalogOpen, setIsCatalogOpen] = useState<boolean>(false);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState<boolean>(false);
  const [replacingItemKey, setReplacingItemKey] = useState<string | null>(null);
  const [editingAssessmentsKey, setEditingAssessmentsKey] = useState<
    string | null
  >(null);
  const [forecastScenario, setForecastScenario] =
    useState<ForecastScenario>("balanced");
  const [isForecastModalOpen, setIsForecastModalOpen] =
    useState<boolean>(false);
  const [renamingPlanId, setRenamingPlanId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>("");
  const [statusNotice, setStatusNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [locale, setLocale] = useState<Locale>("en");
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  const t = UI_TEXT[locale];

  // Hydrate saved multi-plan workspace & language preference on mount
  useEffect(() => {
    const saved = loadWorkspaceFromStorage();
    if (saved) {
      const migrationKey = "unimelb-bsc-default-actual-migrated-v2";
      const assessmentAuditMigrationKey =
        "unimelb-bsc-assessments-audit-v2-migrated";
      const updatedAssessmentCodes = new Set([
        "COMP10002",
        "MAST10007",
        "SCIE10005",
        "SWEN20003",
        "COMP30023",
        "COMP30018",
        "ECON10003",
        "FNCE10002",
        "FLTV10010",
        "CCDP10003",
        "MUSI20225",
        "MUSI20164",
      ]);
      let hydrated = saved;
      let shouldMarkActualMigrated = false;
      let shouldMarkAuditMigrated = false;
      try {
        if (!window.localStorage.getItem(migrationKey)) {
          hydrated = {
            ...hydrated,
            plans: hydrated.plans.map((entry) => ({
              ...entry,
              plan: {
                ...entry.plan,
                plannedCourses: entry.plan.plannedCourses.map((course) =>
                  course.score === null && course.gradeStatus === "expected"
                    ? { ...course, gradeStatus: "actual" }
                    : course
                ),
              },
            })),
          };
          shouldMarkActualMigrated = true;
        }
        // Clear stale unscored saved assessment arrays on subjects updated by the strict Handbook audit
        if (!window.localStorage.getItem(assessmentAuditMigrationKey)) {
          hydrated = {
            ...hydrated,
            plans: hydrated.plans.map((entry) => ({
              ...entry,
              plan: {
                ...entry.plan,
                plannedCourses: entry.plan.plannedCourses.map((course) => {
                  if (
                    !updatedAssessmentCodes.has(course.courseCode) ||
                    !course.assessments ||
                    course.assessments.length === 0
                  ) {
                    return course;
                  }
                  const hasAnyEnteredScore = course.assessments.some(
                    (a) =>
                      a.score !== null ||
                      (a.rawScore !== undefined && a.rawScore !== null)
                  );
                  if (hasAnyEnteredScore) return course;
                  const nextCourse = { ...course };
                  delete nextCourse.assessments;
                  return nextCourse;
                }),
              },
            })),
          };
          shouldMarkAuditMigrated = true;
        }
        if (shouldMarkActualMigrated || shouldMarkAuditMigrated) {
          saveWorkspaceToStorage(hydrated);
          if (shouldMarkActualMigrated) {
            window.localStorage.setItem(migrationKey, "1");
          }
          if (shouldMarkAuditMigrated) {
            window.localStorage.setItem(assessmentAuditMigrationKey, "1");
          }
        }
      } catch {
        // Ignore storage errors
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setWorkspace(hydrated);
    }
    setLocale(loadLocaleFromStorage());
    setIsHydrated(true);
  }, []);

  // Auto-save whenever workspace state changes after hydration
  useEffect(() => {
    if (!isHydrated) return;
    saveWorkspaceToStorage(workspace);
  }, [isHydrated, workspace]);

  const handleToggleLocale = () => {
    setLocale((prev) => {
      const next: Locale = prev === "en" ? "zh" : "en";
      saveLocaleToStorage(next);
      return next;
    });
  };

  const activeEntry: NamedDegreePlan = useMemo(() => {
    return (
      workspace.plans.find((p) => p.id === workspace.activePlanId) ??
      workspace.plans[0]
    );
  }, [workspace]);

  const activePlan = activeEntry.plan;
  const {
    plannedCourses,
    enabledOptionalSemesters,
    allowOverload,
    customCourses,
  } = activePlan;
  const waivedCourses = useMemo(
    () => activePlan.waivedCourses ?? [],
    [activePlan.waivedCourses]
  );
  const waivedPrereqFor = useMemo(
    () => activePlan.waivedPrereqFor ?? [],
    [activePlan.waivedPrereqFor]
  );
  const semesterSlotLimits = useMemo(
    () => activePlan.semesterSlotLimits ?? {},
    [activePlan.semesterSlotLimits]
  );

  const updateActivePlan = (updater: (prev: DegreePlan) => DegreePlan) => {
    setWorkspace((prev) => ({
      ...prev,
      plans: prev.plans.map((entry) =>
        entry.id === activeEntry.id
          ? { ...entry, plan: updater(entry.plan) }
          : entry
      ),
    }));
  };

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

  const wamForecast = useMemo(
    () => calculateWamForecast(plannedCourses, fullCatalog, forecastScenario),
    [plannedCourses, fullCatalog, forecastScenario]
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

  // Quick summary stats per plan tab for side-by-side comparison
  const planTabStats = useMemo(() => {
    return new Map(
      workspace.plans.map((entry) => {
        const cat = [
          ...initialCatalog,
          ...PLACEHOLDER_COURSES,
          ...entry.plan.customCourses,
        ];
        const summary = calculateWamSummary(entry.plan.plannedCourses, cat);
        const tabForecast = calculateWamForecast(
          entry.plan.plannedCourses,
          cat,
          forecastScenario
        );
        return [
          entry.id,
          {
            credits: summary.credits.total,
            projectedWam: tabForecast.projectedWam ?? summary.projectedWam,
          },
        ];
      })
    );
  }, [workspace.plans, initialCatalog, forecastScenario]);

  // Multi-plan actions
  const handleSelectPlan = (planId: string) => {
    setWorkspace((prev) => ({ ...prev, activePlanId: planId }));
    setSelectedCourseCode(null);
    setSelectedSemesterId("Y1-S1");
    setRenamingPlanId(null);
  };

  const handleCreatePlan = (duplicateActive: boolean) => {
    if (workspace.plans.length >= MAX_PLANS) {
      setStatusNotice({
        type: "error",
        text: `You can compare up to ${MAX_PLANS} plans at once.`,
      });
      return;
    }
    const newId = `plan-${Date.now().toString(36)}`;
    const newName = duplicateActive
      ? `${activeEntry.name} (Copy)`
      : `Plan ${String.fromCharCode(65 + workspace.plans.length)}`;
    const newPlan: DegreePlan = duplicateActive
      ? (JSON.parse(JSON.stringify(activePlan)) as DegreePlan)
      : { ...EMPTY_DEGREE_PLAN };

    setWorkspace((prev) => ({
      ...prev,
      activePlanId: newId,
      plans: [...prev.plans, { id: newId, name: newName, plan: newPlan }],
    }));
    setSelectedCourseCode(null);
    setSelectedSemesterId("Y1-S1");
  };

  const handleDeletePlan = (planId: string) => {
    if (workspace.plans.length <= 1) return;
    const target = workspace.plans.find((p) => p.id === planId);
    if (
      target &&
      target.plan.plannedCourses.length > 0 &&
      !window.confirm(`Delete "${target.name}"?`)
    ) {
      return;
    }
    setWorkspace((prev) => {
      const remaining = prev.plans.filter((p) => p.id !== planId);
      const nextActive =
        prev.activePlanId === planId ? remaining[0].id : prev.activePlanId;
      return { ...prev, activePlanId: nextActive, plans: remaining };
    });
    setSelectedCourseCode(null);
  };

  const handleCommitRename = () => {
    if (!renamingPlanId) return;
    const trimmed = renameDraft.trim();
    if (trimmed.length > 0) {
      setWorkspace((prev) => ({
        ...prev,
        plans: prev.plans.map((p) =>
          p.id === renamingPlanId ? { ...p, name: trimmed } : p
        ),
      }));
    }
    setRenamingPlanId(null);
  };

  // Active plan course actions
  const handleOpenCatalogForSemester = (semesterId: string) => {
    setSelectedSemesterId(semesterId);
    setIsCatalogOpen(true);
  };

  const handleUpdateSemesterSlotLimit = (
    semesterId: string,
    slotLimit: number | undefined
  ) => {
    updateActivePlan((prev) => {
      const nextLimits = { ...(prev.semesterSlotLimits ?? {}) };
      if (slotLimit === undefined) {
        delete nextLimits[semesterId];
      } else {
        nextLimits[semesterId] = slotLimit;
      }
      return {
        ...prev,
        semesterSlotLimits:
          Object.keys(nextLimits).length > 0 ? nextLimits : undefined,
      };
    });
  };

  const handleToggleOptionalSemester = (semesterId: string) => {
    updateActivePlan((prev) => {
      const exists = prev.enabledOptionalSemesters.includes(semesterId);
      if (exists) {
        if (selectedSemesterId === semesterId) {
          setSelectedSemesterId("Y1-S1");
        }
        return {
          ...prev,
          enabledOptionalSemesters: prev.enabledOptionalSemesters.filter(
            (id) => id !== semesterId
          ),
          plannedCourses: prev.plannedCourses.map((c) =>
            c.semesterId === semesterId ? { ...c, semesterId: "Y1-S1" } : c
          ),
        };
      }
      return {
        ...prev,
        enabledOptionalSemesters: [
          ...prev.enabledOptionalSemesters,
          semesterId,
        ],
      };
    });
  };

  const handleAddCourse = (
    courseCode: string,
    semesterId: string,
    courseOverride?: Course
  ) => {
    const course = courseOverride ?? courseMap.get(courseCode);
    if (!course) return;
    const isPlaceholder = Boolean(course.isPlaceholder);

    if (
      wamSummary.credits.total + course.credits >
      VALIDATION_RULES.TOTAL_MAX_CREDITS
    ) {
      setStatusNotice({
        type: "error",
        text: t.creditCapExceedNotice,
      });
      return;
    }

    updateActivePlan((prev) => {
      if (
        !isPlaceholder &&
        prev.plannedCourses.some((p) => p.courseCode === courseCode)
      ) {
        return prev;
      }

      const prevCatalogMap = new Map<string, Course>(courseMap);
      for (const c of prev.customCourses) {
        prevCatalogMap.set(c.code, c);
      }
      prevCatalogMap.set(course.code, course);
      const prevTotalCredits = prev.plannedCourses.reduce(
        (sum, item) => sum + (prevCatalogMap.get(item.courseCode)?.credits ?? 0),
        0
      );
      if (prevTotalCredits + course.credits > VALIDATION_RULES.TOTAL_MAX_CREDITS) {
        return prev;
      }

      return {
        ...prev,
        plannedCourses: [
          ...prev.plannedCourses,
          {
            ...(isPlaceholder
              ? { id: createPlaceholderInstanceId(courseCode) }
              : {}),
            courseCode,
            semesterId,
            score: null,
            gradeStatus: "actual",
          },
        ],
      };
    });
  };

  const handleRemoveCourse = (itemKey: string) => {
    const target = plannedCourses.find((p) => getPlannedItemKey(p) === itemKey);
    updateActivePlan((prev) => ({
      ...prev,
      plannedCourses: prev.plannedCourses.filter(
        (p) => getPlannedItemKey(p) !== itemKey
      ),
    }));
    if (target && selectedCourseCode === target.courseCode) {
      setSelectedCourseCode(null);
    }
  };

  const handleToggleSelectCourse = (courseCode: string) => {
    setSelectedCourseCode((prev) => (prev === courseCode ? null : courseCode));
  };

  const handleMoveCourse = (itemKey: string, targetSemesterId: string) => {
    updateActivePlan((prev) => ({
      ...prev,
      plannedCourses: prev.plannedCourses.map((p) =>
        getPlannedItemKey(p) === itemKey
          ? { ...p, semesterId: targetSemesterId }
          : p
      ),
    }));
  };

  const handleSwapCourses = (sourceItemKey: string, targetItemKey: string) => {
    if (sourceItemKey === targetItemKey) return;
    updateActivePlan((prev) => {
      const sourceIdx = prev.plannedCourses.findIndex(
        (p) => getPlannedItemKey(p) === sourceItemKey
      );
      const targetIdx = prev.plannedCourses.findIndex(
        (p) => getPlannedItemKey(p) === targetItemKey
      );
      if (sourceIdx === -1 || targetIdx === -1) return prev;

      const next = [...prev.plannedCourses];
      const sourceItem = next[sourceIdx];
      const targetItem = next[targetIdx];

      next[sourceIdx] = { ...targetItem, semesterId: sourceItem.semesterId };
      next[targetIdx] = { ...sourceItem, semesterId: targetItem.semesterId };

      return {
        ...prev,
        plannedCourses: next,
      };
    });
  };

  const handleUpdateScore = (itemKey: string, score: number | null) => {
    updateActivePlan((prev) => ({
      ...prev,
      plannedCourses: prev.plannedCourses.map((p) =>
        getPlannedItemKey(p) === itemKey ? { ...p, score } : p
      ),
    }));
  };

  const handleUpdateGradeStatus = (
    itemKey: string,
    gradeStatus: GradeStatus
  ) => {
    updateActivePlan((prev) => ({
      ...prev,
      plannedCourses: prev.plannedCourses.map((p) =>
        getPlannedItemKey(p) === itemKey ? { ...p, gradeStatus } : p
      ),
    }));
  };

  const handleReplacePlaceholder = (itemKey: string, newCourseCode: string) => {
    const existingItem = plannedCourses.find(
      (p) => getPlannedItemKey(p) === itemKey
    );
    const oldCourse = existingItem
      ? courseMap.get(existingItem.courseCode)
      : undefined;
    const newCourse = courseMap.get(newCourseCode);
    if (
      oldCourse &&
      newCourse &&
      wamSummary.credits.total - oldCourse.credits + newCourse.credits >
        VALIDATION_RULES.TOTAL_MAX_CREDITS
    ) {
      setStatusNotice({
        type: "error",
        text: t.creditCapExceedNotice,
      });
      return;
    }

    updateActivePlan((prev) => {
      if (prev.plannedCourses.some((p) => p.courseCode === newCourseCode)) {
        return prev;
      }
      return {
        ...prev,
        plannedCourses: prev.plannedCourses.map((p) => {
          if (getPlannedItemKey(p) !== itemKey) return p;
          return {
            courseCode: newCourseCode,
            semesterId: p.semesterId,
            score: p.score,
            gradeStatus: p.gradeStatus,
          };
        }),
      };
    });
    setReplacingItemKey(null);
  };

  const handleSaveAssessments = (
    itemKey: string,
    assessments: AssessmentItem[],
    syncedScore: number | null | undefined
  ) => {
    updateActivePlan((prev) => ({
      ...prev,
      plannedCourses: prev.plannedCourses.map((p) => {
        if (getPlannedItemKey(p) !== itemKey) return p;
        return {
          ...p,
          assessments,
          ...(syncedScore !== undefined ? { score: syncedScore } : {}),
        };
      }),
    }));
    setEditingAssessmentsKey(null);
  };

  const handleWaiveCourse = (courseCode: string) => {
    updateActivePlan((prev) => {
      const existing = prev.waivedCourses ?? [];
      if (existing.includes(courseCode)) return prev;
      return { ...prev, waivedCourses: [...existing, courseCode] };
    });
  };

  const handleRemoveWaivedCourse = (courseCode: string) => {
    updateActivePlan((prev) => ({
      ...prev,
      waivedCourses: (prev.waivedCourses ?? []).filter((c) => c !== courseCode),
    }));
  };

  const handleWaivePrereqFor = (courseCode: string) => {
    updateActivePlan((prev) => {
      const existing = prev.waivedPrereqFor ?? [];
      if (existing.includes(courseCode)) return prev;
      return { ...prev, waivedPrereqFor: [...existing, courseCode] };
    });
  };

  const handleRemoveWaivedPrereqFor = (courseCode: string) => {
    updateActivePlan((prev) => ({
      ...prev,
      waivedPrereqFor: (prev.waivedPrereqFor ?? []).filter(
        (c) => c !== courseCode
      ),
    }));
  };

  const handleApplyForecastToBoard = () => {
    const predictedByKey = new Map<string, number>();
    for (const entry of wamForecast.courseForecasts) {
      if (entry.source === "model-predicted") {
        predictedByKey.set(entry.itemKey, Math.round(entry.score));
      }
    }
    if (predictedByKey.size === 0) return;

    updateActivePlan((prev) => ({
      ...prev,
      plannedCourses: prev.plannedCourses.map((p) => {
        const key = getPlannedItemKey(p);
        const predicted = predictedByKey.get(key);
        if (predicted === undefined || p.score !== null) return p;
        return {
          ...p,
          score: predicted,
          gradeStatus: "expected",
        };
      }),
    }));
  };

  const handleLoadDemoPlan = () => {
    if (
      plannedCourses.length > 0 &&
      !window.confirm(
        `Replace "${activeEntry.name}" with the 300-credit Demo Plan?`
      )
    ) {
      return;
    }
    const demo = createDemoDegreePlan();
    updateActivePlan(() => demo);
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
    if (!window.confirm(`Clear all planned courses from "${activeEntry.name}"?`)) {
      return;
    }
    updateActivePlan((prev) => ({
      ...EMPTY_DEGREE_PLAN,
      customCourses: prev.customCourses,
    }));
    setSelectedCourseCode(null);
    setSelectedSemesterId("Y1-S1");
  };

  const handleCreateCustomCourse = (
    course: Course,
    addToCurrentSemester: boolean
  ) => {
    updateActivePlan((prev) => ({
      ...prev,
      customCourses: [...prev.customCourses, course],
    }));
    if (addToCurrentSemester) {
      handleAddCourse(course.code, selectedSemesterId, course);
    }
  };

  const handleDeleteCustomCourse = (courseCode: string) => {
    updateActivePlan((prev) => ({
      ...prev,
      customCourses: prev.customCourses.filter((c) => c.code !== courseCode),
      plannedCourses: prev.plannedCourses.filter(
        (p) => p.courseCode !== courseCode
      ),
    }));
    setSelectedCourseCode((prev) => (prev === courseCode ? null : prev));
  };

  const handleExportJson = () => {
    const json = JSON.stringify(workspace, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement("a");
    link.href = url;
    link.download = `unimelb-bsc-plans-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusNotice({
      type: "success",
      text: `Backup saved (${workspace.plans.length} ${
        workspace.plans.length === 1 ? "plan" : "plans"
      }).`,
    });
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const raw: unknown = JSON.parse(text);
      const parsed = parseWorkspace(raw);
      if (!parsed) {
        setStatusNotice({
          type: "error",
          text: "Invalid backup file: missing expected degree plan data.",
        });
        return;
      }

      setWorkspace(parsed);
      setSelectedCourseCode(null);
      setSelectedSemesterId("Y1-S1");
      setStatusNotice({
        type: "success",
        text: `Restored ${parsed.plans.length} ${
          parsed.plans.length === 1 ? "plan" : "plans"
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
    <div className="flex min-h-screen flex-col bg-[#F6F8FB] text-slate-900">
      <WamDashboard
        locale={locale}
        onToggleLocale={handleToggleLocale}
        summary={wamSummary}
        forecast={wamForecast}
        onOpenForecastModal={() => setIsForecastModalOpen(true)}
        validation={validation}
        hasPlannedCourses={plannedCourses.length > 0}
        onLoadDemoPlan={handleLoadDemoPlan}
        onClearPlan={handleClearPlan}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        statusNotice={statusNotice}
        onDismissNotice={() => setStatusNotice(null)}
      />

      {/* Multi-Plan Tabs & View Mode Toggle Bar */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-1.5">
          {workspace.plans.map((entry) => {
            const isActive = entry.id === activeEntry.id;
            const stats = planTabStats.get(entry.id);
            const isRenaming = renamingPlanId === entry.id;

            return (
              <div
                key={entry.id}
                onClick={() => {
                  if (!isRenaming) handleSelectPlan(entry.id);
                }}
                className={`group flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-all ${
                  isActive
                    ? "border-[#094183] bg-white font-semibold text-[#094183] shadow-sm"
                    : "border-slate-200 bg-white/70 text-slate-600 hover:border-slate-300 hover:bg-white"
                }`}
              >
                {isRenaming ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleCommitRename();
                    }}
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={handleCommitRename}
                      autoFocus
                      maxLength={28}
                      className="w-28 rounded border border-[#094183] px-1.5 py-0.5 text-xs text-slate-900 focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Save plan name"
                      className="rounded p-0.5 text-emerald-600 hover:bg-emerald-50"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  </form>
                ) : (
                  <>
                    <span>{entry.name}</span>
                    {stats && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-500">
                        {stats.credits} pts
                        {stats.projectedWam !== null
                          ? ` · ${stats.projectedWam.toFixed(1)}`
                          : ""}
                      </span>
                    )}
                    {isActive && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenamingPlanId(entry.id);
                          setRenameDraft(entry.name);
                        }}
                        title="Rename plan"
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    )}
                    {workspace.plans.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePlan(entry.id);
                        }}
                        title="Delete plan"
                        className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })}

          {workspace.plans.length < MAX_PLANS && (
            <>
              <button
                type="button"
                onClick={() => handleCreatePlan(true)}
                title={t.compareCopy}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white/80 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-[#094183]"
              >
                <Copy className="h-3 w-3" />
                {t.compareCopy}
              </button>
              <button
                type="button"
                onClick={() => handleCreatePlan(false)}
                title={t.newPlan}
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 bg-white/60 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-[#094183]/40 hover:bg-white hover:text-[#094183]"
              >
                <Plus className="h-3 w-3" />
                {t.newPlan}
              </button>
            </>
          )}
        </div>

        {/* Right Controls: Subject Search Drawer Trigger + View Mode Switcher */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCatalogOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#094183] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#073266]"
          >
            <Search className="h-3.5 w-3.5" />
            {t.subjectSearch}
          </button>

          <div className="inline-flex rounded-xl border border-slate-200/80 bg-slate-100/90 p-1">
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                viewMode === "board"
                  ? "bg-white text-[#094183] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {t.semesterBoard}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("graph")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                viewMode === "graph"
                  ? "bg-white text-[#094183] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              {t.dagGraph}
            </button>
          </div>
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 py-4 sm:px-6">
        <div className="min-w-0 flex-1">
          {viewMode === "board" ? (
            <SemesterBoard
              locale={locale}
              visibleSemesters={visibleSemesters}
              enabledOptionalSemesters={enabledOptionalSemesters}
              onToggleOptionalSemester={handleToggleOptionalSemester}
              plannedCourses={plannedCourses}
              courseMap={courseMap}
              selectedSemesterId={selectedSemesterId}
              onSelectSemester={setSelectedSemesterId}
              onOpenCatalogForSemester={handleOpenCatalogForSemester}
              allowOverload={allowOverload}
              onToggleAllowOverload={() =>
                updateActivePlan((prev) => ({
                  ...prev,
                  allowOverload: !prev.allowOverload,
                }))
              }
              waivedCourses={waivedCourses}
              waivedPrereqFor={waivedPrereqFor}
              totalCredits={wamSummary.credits.total}
              semesterSlotLimits={semesterSlotLimits}
              onUpdateSemesterSlotLimit={handleUpdateSemesterSlotLimit}
              onWaiveCourse={handleWaiveCourse}
              onRemoveWaivedCourse={handleRemoveWaivedCourse}
              onWaivePrereqFor={handleWaivePrereqFor}
              onRemoveWaivedPrereqFor={handleRemoveWaivedPrereqFor}
              validation={validation}
              onRemoveCourse={handleRemoveCourse}
              onMoveCourse={handleMoveCourse}
              onSwapCourses={handleSwapCourses}
              onAddCourse={handleAddCourse}
              onUpdateScore={handleUpdateScore}
              onUpdateGradeStatus={handleUpdateGradeStatus}
              onOpenReplacePlaceholder={(itemKey) =>
                setReplacingItemKey(itemKey)
              }
              onOpenAssessments={(itemKey) =>
                setEditingAssessmentsKey(itemKey)
              }
            />
          ) : (
            <DependencyGraphView
              locale={locale}
              visibleSemesters={visibleSemesters}
              plannedCourses={plannedCourses}
              courseMap={courseMap}
              selectedCourseCode={selectedCourseCode}
              dependencyChain={dependencyChain}
              validation={validation}
              onToggleSelectCourse={handleToggleSelectCourse}
              onClearSelectedCourse={() => setSelectedCourseCode(null)}
            />
          )}
        </div>
      </main>

      <CourseCatalog
        isOpen={isCatalogOpen}
        onClose={() => setIsCatalogOpen(false)}
        locale={locale}
        catalog={fullCatalog}
        plannedCodes={plannedCodes}
        plannedCounts={plannedCounts}
        totalCredits={wamSummary.credits.total}
        visibleSemesters={visibleSemesters}
        selectedSemesterId={selectedSemesterId}
        onSelectSemester={setSelectedSemesterId}
        onAddCourse={handleAddCourse}
        onRemoveCourse={handleRemoveCourse}
        onOpenCustomCourseModal={() => setIsCustomModalOpen(true)}
        onDeleteCustomCourse={handleDeleteCustomCourse}
      />

      {isCustomModalOpen && (
        <CustomCourseModal
          locale={locale}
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
              locale={locale}
              placeholderCourse={placeholderCourse}
              semesterLabel={semLabel}
              catalog={fullCatalog}
              plannedCodes={plannedCodes}
              totalCredits={wamSummary.credits.total}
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
              locale={locale}
              course={course}
              semesterLabel={semLabel}
              initialAssessments={item.assessments}
              initialCourseScore={item.score}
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

      {isForecastModalOpen && (
        <WamForecastModal
          locale={locale}
          forecast={wamForecast}
          scenario={forecastScenario}
          onChangeScenario={setForecastScenario}
          onApplyPredictionsToBoard={handleApplyForecastToBoard}
          onClose={() => setIsForecastModalOpen(false)}
        />
      )}

      <footer className="border-t border-slate-200 bg-white px-4 py-3 text-center text-xs text-slate-400">
        {t.footerDisclaimer}
      </footer>
    </div>
  );
}
