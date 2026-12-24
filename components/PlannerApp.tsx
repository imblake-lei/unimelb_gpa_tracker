"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Plus,
  Copy,
  X,
  Pencil,
  Check,
  CheckCircle2,
  AlertCircle,
  Undo2,
  GitCompareArrows,
  Share2,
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
import { ALL_SEMESTERS, getVisibleSemesters } from "@/lib/semesters";
import { normalizeNote, nextSemesterPressure } from "@/lib/planMeta";
import { calculateWamSummary } from "@/lib/wam";
import {
  calculateWamForecast,
  type ForecastScenario,
} from "@/lib/wamForecast";
import {
  VALIDATION_RULES,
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
import {
  applyThemeToDocument,
  loadThemeFromStorage,
  saveThemeToStorage,
  type ThemeMode,
} from "@/lib/theme";
import {
  fetchCloudWorkspace,
  hasMeaningfulWorkspaceData,
  saveCloudWorkspace,
  serializeWorkspaceForCompare,
  type CloudSyncStatus,
  type CloudWorkspaceRecord,
} from "@/lib/cloudSync";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { WamDashboard } from "./WamDashboard";
import { SemesterBoard } from "./SemesterBoard";
import { CourseCatalog } from "./CourseCatalog";
import { CustomCourseModal } from "./CustomCourseModal";
import { ReplacePlaceholderModal } from "./ReplacePlaceholderModal";
import { AssessmentModal } from "./AssessmentModal";
import { WamForecastModal } from "./WamForecastModal";
import { CloudSyncModal } from "./CloudSyncModal";
import { PlanCompareModal, type ComparePlanOption } from "./PlanCompareModal";
import { ShareModal } from "./ShareModal";
import {
  decodeSharedPlan,
  extractShareTokenFromSearch,
  type DecodedSharedPlan,
} from "@/lib/shareLink";

interface PlannerAppProps {
  initialCatalog: Course[];
}

const MAX_PLANS = 4;
const FORECAST_SCENARIO_STORAGE_KEY = "unimelb-bsc-forecast-scenario-v1";

function createPlanId(): string {
  return `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

interface FloatingToast {
  id: number;
  type: "success" | "error" | "info";
  text: string;
  undoLabel?: string;
  onUndo?: () => void;
}

export function PlannerApp({ initialCatalog }: PlannerAppProps) {
  const [workspace, setWorkspace] = useState<MultiPlanWorkspace>(() =>
    createDefaultWorkspace()
  );
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("Y1-S1");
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
  const [statusNotice, setStatusNotice] = useState<FloatingToast | null>(null);
  const [locale, setLocale] = useState<Locale>("en");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [isCompareOpen, setIsCompareOpen] = useState<boolean>(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [sharedPreview, setSharedPreview] =
    useState<DecodedSharedPlan | null>(null);

  // Cloud Sync (Supabase Auth + Postgres)
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [isCloudModalOpen, setIsCloudModalOpen] = useState<boolean>(false);
  const [cloudSyncStatus, setCloudSyncStatus] =
    useState<CloudSyncStatus>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [pendingCloudConflict, setPendingCloudConflict] =
    useState<CloudWorkspaceRecord | null>(null);

  const t = UI_TEXT[locale];
  const isZh = locale === "zh";

  const toastSeqRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const workspaceRef = useRef<MultiPlanWorkspace>(workspace);
  const lastSyncedPayloadRef = useRef<string | null>(null);
  const initializedCloudUserIdRef = useRef<string | null>(null);
  const syncDebounceRef = useRef<number | null>(null);

  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);

  const showToast = useCallback(
    (toast: Omit<FloatingToast, "id">, durationMs = 4500) => {
      toastSeqRef.current += 1;
      const id = toastSeqRef.current;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setStatusNotice({ ...toast, id });
      toastTimerRef.current = window.setTimeout(() => {
        setStatusNotice((prev) => (prev && prev.id === id ? null : prev));
        toastTimerRef.current = null;
      }, durationMs);
    },
    []
  );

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
    const savedTheme = loadThemeFromStorage();
    setTheme(savedTheme);
    applyThemeToDocument(savedTheme);
    try {
      const savedScenario = window.localStorage.getItem(
        FORECAST_SCENARIO_STORAGE_KEY
      );
      if (
        savedScenario === "conservative" ||
        savedScenario === "balanced" ||
        savedScenario === "optimistic"
      ) {
        setForecastScenario(savedScenario);
      }
    } catch {
      // Ignore storage errors
    }
    try {
      const shareToken = extractShareTokenFromSearch(window.location.search);
      if (shareToken) {
        const decoded = decodeSharedPlan(shareToken);
        if (decoded) {
          setSharedPreview(decoded);
        }
      }
    } catch {
      // Ignore malformed share URL
    }
    setIsHydrated(true);
  }, []);

  // Persist forecast scenario selection
  const handleChangeForecastScenario = (next: ForecastScenario) => {
    setForecastScenario(next);
    try {
      window.localStorage.setItem(FORECAST_SCENARIO_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  // Global keyboard shortcut: Cmd/Ctrl + K or "/" opens Course Catalog
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const hasOpenModal =
        isCustomModalOpen ||
        replacingItemKey !== null ||
        editingAssessmentsKey !== null ||
        isForecastModalOpen ||
        isCloudModalOpen ||
        isShareModalOpen;
      if (hasOpenModal) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCatalogOpen((v) => !v);
        return;
      }

      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        setIsCatalogOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isCustomModalOpen,
    replacingItemKey,
    editingAssessmentsKey,
    isForecastModalOpen,
    isCloudModalOpen,
    isShareModalOpen,
  ]);

  // Auto-save whenever workspace state changes after hydration
  useEffect(() => {
    if (!isHydrated) return;
    saveWorkspaceToStorage(workspace);
  }, [isHydrated, workspace]);

  // Push workspace to Supabase cloud
  const pushWorkspaceToCloud = useCallback(
    async (userId: string, nextWorkspace: MultiPlanWorkspace) => {
      setCloudSyncStatus("syncing");
      setCloudSyncError(null);
      const { updatedAt, error } = await saveCloudWorkspace(
        userId,
        nextWorkspace
      );
      if (error) {
        setCloudSyncStatus("error");
        setCloudSyncError(error);
        return false;
      }
      lastSyncedPayloadRef.current =
        serializeWorkspaceForCompare(nextWorkspace);
      setLastSyncedAt(updatedAt);
      setCloudSyncStatus("synced");
      return true;
    },
    []
  );

  // Sync user session on auto-restore or fresh sign-in
  const syncForAuthenticatedUser = useCallback(
    async (
      user: User,
      trigger: "auto-restore" | "signin" | "signup"
    ) => {
      initializedCloudUserIdRef.current = user.id;
      setCloudUser(user);
      setCloudSyncStatus("syncing");
      setCloudSyncError(null);

      const { data: cloudRecord, error } = await fetchCloudWorkspace(user.id);
      if (error) {
        setCloudSyncStatus("error");
        setCloudSyncError(error);
        return;
      }

      const localWs = workspaceRef.current;
      const localSerialized = serializeWorkspaceForCompare(localWs);
      const localHasData = hasMeaningfulWorkspaceData(localWs);

      if (cloudRecord) {
        const cloudSerialized = serializeWorkspaceForCompare(
          cloudRecord.workspace
        );

        if (
          cloudSerialized === localSerialized ||
          !localHasData ||
          trigger === "auto-restore"
        ) {
          lastSyncedPayloadRef.current = cloudSerialized;
          setWorkspace(cloudRecord.workspace);
          setLastSyncedAt(cloudRecord.updatedAt);
          setCloudSyncStatus("synced");
          setPendingCloudConflict(null);
          if (trigger !== "auto-restore") {
            setIsCloudModalOpen(false);
            showToast({
              type: "success",
              text: isZh
                ? "已登录并同步云端课表"
                : "Signed in and synced from cloud.",
            });
          }
          return;
        }

        // Both local and cloud have different meaningful plans — ask the user
        setPendingCloudConflict(cloudRecord);
        setCloudSyncStatus("idle");
        setIsCloudModalOpen(true);
        return;
      }

      // Cloud has no saved data yet — upload local workspace
      const ok = await pushWorkspaceToCloud(user.id, localWs);
      if (ok && trigger !== "auto-restore") {
        setIsCloudModalOpen(false);
        showToast({
          type: "success",
          text: isZh
            ? "已登录，当前课表已备份至云端"
            : "Signed in — your plans are now backed up to the cloud.",
        });
      }
    },
    [isZh, pushWorkspaceToCloud, showToast]
  );

  // Restore persisted Supabase session automatically on page load
  useEffect(() => {
    if (!isHydrated || !isSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const sessionUser = data.session?.user ?? null;
      if (
        sessionUser &&
        initializedCloudUserIdRef.current !== sessionUser.id
      ) {
        void syncForAuthenticatedUser(sessionUser, "auto-restore");
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;
        const sessionUser = session?.user ?? null;
        if (!sessionUser) {
          initializedCloudUserIdRef.current = null;
          lastSyncedPayloadRef.current = null;
          setCloudUser(null);
          setCloudSyncStatus("idle");
          setLastSyncedAt(null);
          setCloudSyncError(null);
          setPendingCloudConflict(null);
          return;
        }
        setCloudUser(sessionUser);
        if (initializedCloudUserIdRef.current !== sessionUser.id) {
          void syncForAuthenticatedUser(sessionUser, "auto-restore");
        }
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [isHydrated, syncForAuthenticatedUser]);

  // Debounced silent cloud save whenever workspace changes while signed in
  useEffect(() => {
    if (!isHydrated || !cloudUser || pendingCloudConflict) return;
    const serialized = serializeWorkspaceForCompare(workspace);
    if (serialized === lastSyncedPayloadRef.current) return;

    if (syncDebounceRef.current !== null) {
      window.clearTimeout(syncDebounceRef.current);
    }
    syncDebounceRef.current = window.setTimeout(() => {
      syncDebounceRef.current = null;
      void pushWorkspaceToCloud(cloudUser.id, workspaceRef.current);
    }, 1200);

    return () => {
      if (syncDebounceRef.current !== null) {
        window.clearTimeout(syncDebounceRef.current);
        syncDebounceRef.current = null;
      }
    };
  }, [isHydrated, cloudUser, pendingCloudConflict, workspace, pushWorkspaceToCloud]);

  // Flush pending cloud save when mobile/desktop tab goes to background
  useEffect(() => {
    if (!cloudUser || pendingCloudConflict) return;
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "hidden") return;
      const serialized = serializeWorkspaceForCompare(workspaceRef.current);
      if (serialized === lastSyncedPayloadRef.current) return;
      if (syncDebounceRef.current !== null) {
        window.clearTimeout(syncDebounceRef.current);
        syncDebounceRef.current = null;
      }
      void pushWorkspaceToCloud(cloudUser.id, workspaceRef.current);
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [cloudUser, pendingCloudConflict, pushWorkspaceToCloud]);

  const handleResolveUseCloud = () => {
    if (!pendingCloudConflict) return;
    const serialized = serializeWorkspaceForCompare(
      pendingCloudConflict.workspace
    );
    lastSyncedPayloadRef.current = serialized;
    setWorkspace(pendingCloudConflict.workspace);
    setLastSyncedAt(pendingCloudConflict.updatedAt);
    setCloudSyncStatus("synced");
    setPendingCloudConflict(null);
    setIsCloudModalOpen(false);
    showToast({
      type: "success",
      text: isZh ? "已加载云端课表" : "Loaded your cloud plans.",
    });
  };

  const handleResolveUseLocal = async () => {
    if (!cloudUser) return;
    setPendingCloudConflict(null);
    const ok = await pushWorkspaceToCloud(cloudUser.id, workspaceRef.current);
    if (ok) {
      setIsCloudModalOpen(false);
      showToast({
        type: "success",
        text: isZh
          ? "已用当前设备课表更新云端"
          : "Cloud updated with this device's plans.",
      });
    }
  };

  const handleSignOutCloud = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setIsCloudModalOpen(false);
    showToast({
      type: "info",
      text: isZh
        ? "已退出云同步，当前课表仍保留在本地"
        : "Signed out. Your plans remain saved locally.",
    });
  };

  const handleToggleLocale = () => {
    setLocale((prev) => {
      const next: Locale = prev === "en" ? "zh" : "en";
      saveLocaleToStorage(next);
      return next;
    });
  };

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      saveThemeToStorage(next);
      applyThemeToDocument(next);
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
  const isReadOnlyShare = sharedPreview !== null;
  const displayPlan = sharedPreview ? sharedPreview.plan : activePlan;
  const {
    plannedCourses,
    enabledOptionalSemesters,
    allowOverload,
    customCourses,
  } = displayPlan;
  const waivedCourses = useMemo(
    () => displayPlan.waivedCourses ?? [],
    [displayPlan.waivedCourses]
  );
  const waivedPrereqFor = useMemo(
    () => displayPlan.waivedPrereqFor ?? [],
    [displayPlan.waivedPrereqFor]
  );
  const semesterSlotLimits = useMemo(
    () => displayPlan.semesterSlotLimits ?? {},
    [displayPlan.semesterSlotLimits]
  );
  const semesterPressure = useMemo(
    () => displayPlan.semesterPressure ?? {},
    [displayPlan.semesterPressure]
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

  const updatePlanState = (updater: (prev: DegreePlan) => DegreePlan) => {
    if (sharedPreview !== null) {
      showToast({
        type: "info",
        text: isZh
          ? "当前是只读分享视图，请先点击上方「复制到我的方案」再编辑。"
          : "Read-only shared view — click Clone to My Plans first to edit.",
      });
      return;
    }
    updateActivePlan(updater);
  };

  const clearShareParamFromUrl = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("share");
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore history API errors
    }
  };

  const handleCloneSharedPlan = () => {
    if (!sharedPreview) return;
    const clonedPlan = JSON.parse(
      JSON.stringify(sharedPreview.plan)
    ) as DegreePlan;
    const clonedName = sharedPreview.name.slice(0, 28) || "Shared Plan";

    setWorkspace((prev) => {
      if (
        prev.plans.length === 1 &&
        prev.plans[0].plan.plannedCourses.length === 0
      ) {
        return {
          ...prev,
          plans: [{ ...prev.plans[0], name: clonedName, plan: clonedPlan }],
        };
      }
      const newId = createPlanId();
      const basePlans =
        prev.plans.length >= MAX_PLANS ? prev.plans.slice(0, MAX_PLANS - 1) : prev.plans;
      return {
        ...prev,
        activePlanId: newId,
        plans: [...basePlans, { id: newId, name: clonedName, plan: clonedPlan }],
      };
    });

    setSharedPreview(null);
    clearShareParamFromUrl();
    setSelectedSemesterId("Y1-S1");
    showToast({
      type: "success",
      text: isZh
        ? `已将「${clonedName}」复制到你的方案中`
        : `Cloned "${clonedName}" into your plans.`,
    });
  };

  const handleExitSharedPreview = () => {
    setSharedPreview(null);
    clearShareParamFromUrl();
  };
  const updatePlanStateRef = useRef(updatePlanState);
  const activePlanIdRef = useRef(activeEntry.id);
  useEffect(() => {
    updatePlanStateRef.current = updatePlanState;
    activePlanIdRef.current = activeEntry.id;
  });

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
        locale,
      }),
    [
      plannedCourses,
      fullCatalog,
      allowOverload,
      waivedCourses,
      waivedPrereqFor,
      locale,
    ]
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
    setSelectedSemesterId("Y1-S1");
    setRenamingPlanId(null);
  };

  const handleCreatePlan = (duplicateActive: boolean) => {
    if (workspace.plans.length >= MAX_PLANS) {
      showToast({
        type: "error",
        text: isZh
          ? `最多同时对比 ${MAX_PLANS} 个方案。`
          : `You can compare up to ${MAX_PLANS} plans at once.`,
      });
      return;
    }
    const newId = createPlanId();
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
    setSelectedSemesterId("Y1-S1");
  };

  const handleDeletePlan = (planId: string) => {
    if (workspace.plans.length <= 1) return;
    const target = workspace.plans.find((p) => p.id === planId);
    if (
      target &&
      target.plan.plannedCourses.length > 0 &&
      !window.confirm(
        isZh
          ? `确定删除方案「${target.name}」吗？`
          : `Delete "${target.name}"?`
      )
    ) {
      return;
    }
    setWorkspace((prev) => {
      const remaining = prev.plans.filter((p) => p.id !== planId);
      const nextActive =
        prev.activePlanId === planId ? remaining[0].id : prev.activePlanId;
      return { ...prev, activePlanId: nextActive, plans: remaining };
    });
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
    updatePlanState((prev) => {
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
    const exists = enabledOptionalSemesters.includes(semesterId);
    if (exists) {
      const affected = plannedCourses.filter(
        (c) => c.semesterId === semesterId
      );
      const yearMatch = semesterId.match(/^Y(\d)-/);
      const fallbackSemesterId = yearMatch ? `Y${yearMatch[1]}-S2` : "Y1-S1";
      if (affected.length > 0) {
        const confirmed = window.confirm(
          isZh
            ? `${semesterId} 内已有 ${affected.length} 门课，移除后它们会自动移至 ${fallbackSemesterId}，确认移除吗？`
            : `${semesterId} has ${affected.length} course(s). Removing it will move them to ${fallbackSemesterId}. Continue?`
        );
        if (!confirmed) return;
      }
      if (selectedSemesterId === semesterId) {
        setSelectedSemesterId(fallbackSemesterId);
      }
      updatePlanState((prev) => ({
        ...prev,
        enabledOptionalSemesters: prev.enabledOptionalSemesters.filter(
          (id) => id !== semesterId
        ),
        plannedCourses: prev.plannedCourses.map((c) =>
          c.semesterId === semesterId
            ? { ...c, semesterId: fallbackSemesterId }
            : c
        ),
      }));
      return;
    }

    updatePlanState((prev) => ({
      ...prev,
      enabledOptionalSemesters: [
        ...prev.enabledOptionalSemesters,
        semesterId,
      ],
    }));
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
      showToast({
        type: "error",
        text: t.creditCapExceedNotice,
      });
      return;
    }

    updatePlanState((prev) => {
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
    const removedIdx = plannedCourses.findIndex(
      (p) => getPlannedItemKey(p) === itemKey
    );
    const removedItem = removedIdx >= 0 ? plannedCourses[removedIdx] : null;
    const removedPlanId = activeEntry.id;

    updatePlanState((prev) => ({
      ...prev,
      plannedCourses: prev.plannedCourses.filter(
        (p) => getPlannedItemKey(p) !== itemKey
      ),
    }));

    if (removedItem) {
      showToast(
        {
          type: "info",
          text: isZh
            ? `已移除 ${removedItem.courseCode}`
            : `Removed ${removedItem.courseCode}`,
          undoLabel: isZh ? "撤销" : "Undo",
          onUndo: () => {
            // Resolve the target plan at undo time so What-If edits stay in the sandbox.
            if (activePlanIdRef.current !== removedPlanId) {
              setStatusNotice(null);
              return;
            }
            updatePlanStateRef.current((plan) => {
              const alreadyExists = plan.plannedCourses.some(
                (p) => getPlannedItemKey(p) === getPlannedItemKey(removedItem)
              );
              if (alreadyExists) return plan;
              const nextList = [...plan.plannedCourses];
              const insertAt = Math.min(removedIdx, nextList.length);
              nextList.splice(insertAt, 0, removedItem);
              return { ...plan, plannedCourses: nextList };
            });
            setStatusNotice(null);
          },
        },
        6000
      );
    }
  };

  const handleMoveCourse = (itemKey: string, targetSemesterId: string) => {
    updatePlanState((prev) => ({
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
    updatePlanState((prev) => {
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
    updatePlanState((prev) => ({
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
    updatePlanState((prev) => ({
      ...prev,
      plannedCourses: prev.plannedCourses.map((p) =>
        getPlannedItemKey(p) === itemKey ? { ...p, gradeStatus } : p
      ),
    }));
  };

  const handleUpdateCourseNote = (
    itemKey: string,
    note: string | undefined
  ) => {
    const cleaned = normalizeNote(note);
    updatePlanState((prev) => ({
      ...prev,
      plannedCourses: prev.plannedCourses.map((p) => {
        if (getPlannedItemKey(p) !== itemKey) return p;
        if (cleaned === undefined) {
          if (p.note === undefined) return p;
          const next = { ...p };
          delete next.note;
          return next;
        }
        return { ...p, note: cleaned };
      }),
    }));
  };

  const handleCycleSemesterPressure = (semesterId: string) => {
    updatePlanState((prev) => {
      const current = (prev.semesterPressure ?? {})[semesterId];
      const next = nextSemesterPressure(current);
      const nextMap = { ...(prev.semesterPressure ?? {}) };
      if (next === undefined) {
        delete nextMap[semesterId];
      } else {
        nextMap[semesterId] = next;
      }
      return {
        ...prev,
        semesterPressure:
          Object.keys(nextMap).length > 0 ? nextMap : undefined,
      };
    });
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
      showToast({
        type: "error",
        text: t.creditCapExceedNotice,
      });
      return;
    }

    updatePlanState((prev) => {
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
    updatePlanState((prev) => ({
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
    updatePlanState((prev) => {
      const existing = prev.waivedCourses ?? [];
      if (existing.includes(courseCode)) return prev;
      return { ...prev, waivedCourses: [...existing, courseCode] };
    });
  };

  const handleRemoveWaivedCourse = (courseCode: string) => {
    updatePlanState((prev) => ({
      ...prev,
      waivedCourses: (prev.waivedCourses ?? []).filter((c) => c !== courseCode),
    }));
  };

  const handleWaivePrereqFor = (courseCode: string) => {
    updatePlanState((prev) => {
      const existing = prev.waivedPrereqFor ?? [];
      if (existing.includes(courseCode)) return prev;
      return { ...prev, waivedPrereqFor: [...existing, courseCode] };
    });
  };

  const handleRemoveWaivedPrereqFor = (courseCode: string) => {
    updatePlanState((prev) => ({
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

    updatePlanState((prev) => ({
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
        isZh
          ? `确定用 300 学分示例方案覆盖「${activeEntry.name}」吗？`
          : `Replace "${activeEntry.name}" with the 300-credit Demo Plan?`
      )
    ) {
      return;
    }
    const demo = createDemoDegreePlan();
    updatePlanState(() => demo);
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
    if (
      !window.confirm(
        isZh
          ? `确定清空「${activeEntry.name}」中的所有排课吗？`
          : `Clear all planned courses from "${activeEntry.name}"?`
      )
    ) {
      return;
    }
    updatePlanState((prev) => ({
      ...EMPTY_DEGREE_PLAN,
      customCourses: prev.customCourses,
    }));
    setSelectedSemesterId("Y1-S1");
  };

  const handleCreateCustomCourse = (
    course: Course,
    addToCurrentSemester: boolean
  ) => {
    updatePlanState((prev) => ({
      ...prev,
      customCourses: [...prev.customCourses, course],
    }));
    if (addToCurrentSemester) {
      handleAddCourse(course.code, selectedSemesterId, course);
    }
  };

  const handleDeleteCustomCourse = (courseCode: string) => {
    updatePlanState((prev) => ({
      ...prev,
      customCourses: prev.customCourses.filter((c) => c.code !== courseCode),
      plannedCourses: prev.plannedCourses.filter(
        (p) => p.courseCode !== courseCode
      ),
    }));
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
    showToast({
      type: "success",
      text: isZh
        ? `已导出 Backup（共 ${workspace.plans.length} 个方案）`
        : `Backup saved (${workspace.plans.length} ${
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
        showToast({
          type: "error",
          text: isZh
            ? "备份文件格式无效，缺少有效的排课数据。"
            : "Invalid backup file: missing expected degree plan data.",
        });
        return;
      }

      setWorkspace(parsed);
      setSelectedSemesterId("Y1-S1");
      showToast({
        type: "success",
        text: isZh
          ? `已从 ${file.name} 恢复 ${parsed.plans.length} 个方案`
          : `Restored ${parsed.plans.length} ${
              parsed.plans.length === 1 ? "plan" : "plans"
            } from ${file.name}.`,
      });
    } catch {
      showToast({
        type: "error",
        text: isZh
          ? "无法读取备份文件，请选择有效的 JSON 备份。"
          : "Could not read backup file. Please choose a valid plan backup.",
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

  const semesterLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const slot of ALL_SEMESTERS) map.set(slot.id, slot.label);
    return map;
  }, []);

  const comparePlanOptions = useMemo<ComparePlanOption[]>(
    () =>
      workspace.plans.map((entry) => ({
        id: entry.id,
        name: entry.name,
        plan: entry.plan,
        catalog: [
          ...initialCatalog,
          ...PLACEHOLDER_COURSES,
          ...entry.plan.customCourses,
        ],
      })),
    [workspace.plans, initialCatalog]
  );

  const replacingContext = useMemo(() => {
    if (!replacingItemKey) return null;
    const item = plannedCourses.find(
      (p) => getPlannedItemKey(p) === replacingItemKey
    );
    const placeholderCourse = item ? courseMap.get(item.courseCode) : undefined;
    if (!item || !placeholderCourse) return null;
    const semLabel =
      visibleSemesters.find((s) => s.id === item.semesterId)?.label ??
      item.semesterId;
    return { itemKey: replacingItemKey, placeholderCourse, semLabel };
  }, [replacingItemKey, plannedCourses, courseMap, visibleSemesters]);

  const editingAssessmentContext = useMemo(() => {
    if (!editingAssessmentsKey) return null;
    const item = plannedCourses.find(
      (p) => getPlannedItemKey(p) === editingAssessmentsKey
    );
    const course = item ? courseMap.get(item.courseCode) : undefined;
    if (!item || !course) return null;
    const semLabel =
      visibleSemesters.find((s) => s.id === item.semesterId)?.label ??
      item.semesterId;
    return { itemKey: editingAssessmentsKey, item, course, semLabel };
  }, [editingAssessmentsKey, plannedCourses, courseMap, visibleSemesters]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F6F3] text-stone-900 transition-colors duration-200 dark:bg-[#141311] dark:text-[#F5F3EE]">
      <WamDashboard
        locale={locale}
        onToggleLocale={handleToggleLocale}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        summary={wamSummary}
        forecast={wamForecast}
        plannedCourses={plannedCourses}
        courseMap={courseMap}
        onOpenForecastModal={() => setIsForecastModalOpen(true)}
        validation={validation}
        hasPlannedCourses={plannedCourses.length > 0}
        allowOverload={allowOverload}
        onToggleAllowOverload={() =>
          updatePlanState((prev) => ({
            ...prev,
            allowOverload: !prev.allowOverload,
          }))
        }
        onOpenCatalog={() => setIsCatalogOpen(true)}
        onLoadDemoPlan={handleLoadDemoPlan}
        onClearPlan={handleClearPlan}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        cloudEnabled={isSupabaseConfigured}
        cloudUserEmail={cloudUser?.email ?? null}
        cloudSyncStatus={cloudSyncStatus}
        onOpenCloudSync={() => setIsCloudModalOpen(true)}
        onOpenShare={() => setIsShareModalOpen(true)}
      />

      {/* Read-Only Shared Plan Preview Banner */}
      {sharedPreview && (
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6">
          <div className="flex flex-col gap-2.5 rounded-2xl border border-[#094183]/20 bg-[#094183]/[0.05] px-4 py-3 text-xs text-stone-800 dark:border-[#60A5FA]/25 dark:bg-[#60A5FA]/[0.09] dark:text-[#F5F3EE] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Share2 className="mt-0.5 h-4 w-4 shrink-0 text-[#094183] dark:text-[#7CB4FF]" />
              <div>
                <p className="font-semibold text-stone-900 dark:text-[#F5F3EE]">
                  {isZh
                    ? `正在浏览只读分享方案：${sharedPreview.name}`
                    : `Viewing shared plan: ${sharedPreview.name}`}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                  {isZh
                    ? "当前为只读预览，不会影响你自己的课表和云端存档。你可以一键复制一份到自己这边编辑。"
                    : "Read-only preview — your own plans and cloud sync are untouched. Clone a copy to edit."}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 pl-6 sm:pl-0">
              <button
                type="button"
                onClick={handleExitSharedPreview}
                className="rounded-lg border border-black/[0.08] bg-white px-3 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-900 dark:border-white/[0.12] dark:bg-[#24231F] dark:text-stone-300 dark:hover:bg-[#2C2B26]"
              >
                {isZh ? "返回我的课表" : "Back to My Plans"}
              </button>
              <button
                type="button"
                onClick={handleCloneSharedPlan}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#094183] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#073266] dark:bg-[#1D5BB8] dark:hover:bg-[#2563EB]"
              >
                <Copy className="h-3.5 w-3.5" />
                {isZh ? "复制到我的方案" : "Clone to My Plans"}
              </button>
            </div>
          </div>
        </div>
      )}

      {!isReadOnlyShare && (
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2 px-4 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:pt-4">
        <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {workspace.plans.map((entry) => {
            const isActive = entry.id === activeEntry.id;
            const tabStat = planTabStats.get(entry.id);
            const isRenaming = renamingPlanId === entry.id;

            return (
              <div
                key={entry.id}
                onClick={() => {
                  if (!isRenaming) handleSelectPlan(entry.id);
                }}
                className={`group flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-all ${
                  isActive
                    ? "border-black/12 bg-white font-semibold text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.04)] dark:border-white/[0.14] dark:bg-[#23221E] dark:text-[#F5F3EE]"
                    : "border-transparent bg-black/[0.03] text-stone-500 hover:bg-black/[0.05] hover:text-stone-800 dark:bg-white/[0.04] dark:text-stone-400 dark:hover:bg-white/[0.08] dark:hover:text-stone-200"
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
                      className="w-28 rounded border border-[#094183] bg-white px-1.5 py-0.5 text-base text-stone-900 focus:outline-none dark:border-[#60A5FA] dark:bg-[#1C1B18] dark:text-[#F5F3EE] sm:text-xs"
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
                    {tabStat && (
                      <span className="text-[11px] font-normal tabular-nums text-stone-400 dark:text-stone-500">
                        {tabStat.credits} pts
                        {tabStat.projectedWam !== null
                          ? ` · ${tabStat.projectedWam.toFixed(1)}`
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
                        title={isZh ? "重命名方案" : "Rename plan"}
                        className="rounded p-0.5 text-stone-400 opacity-60 transition-opacity hover:bg-stone-100 hover:text-stone-700 hover:opacity-100 dark:hover:bg-white/[0.08] dark:hover:text-stone-200"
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
                        title={isZh ? "删除方案" : "Delete plan"}
                        className="rounded p-0.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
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
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-black/[0.07] bg-white/75 px-2.5 py-1.5 text-xs font-medium text-stone-500 transition-colors hover:bg-white hover:text-stone-900 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-stone-400 dark:hover:bg-white/[0.08] dark:hover:text-stone-100"
              >
                <Copy className="h-3 w-3" />
                {t.compareCopy}
              </button>
              <button
                type="button"
                onClick={() => handleCreatePlan(false)}
                title={t.newPlan}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-dashed border-black/15 bg-transparent px-2.5 py-1.5 text-xs font-medium text-stone-500 transition-colors hover:border-[#094183]/40 hover:bg-white hover:text-[#094183] dark:border-white/[0.14] dark:text-stone-400 dark:hover:border-[#60A5FA]/50 dark:hover:bg-white/[0.06] dark:hover:text-[#7CB4FF]"
              >
                <Plus className="h-3 w-3" />
                {t.newPlan}
              </button>
            </>
          )}

          {/* Compare (≥2 plans) entry point */}
          {workspace.plans.length >= 2 && (
            <button
              type="button"
              onClick={() => setIsCompareOpen(true)}
              title={t.compareTitle}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-black/[0.07] bg-white/75 px-2.5 py-1.5 text-xs font-medium text-stone-500 transition-colors hover:bg-white hover:text-stone-900 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-stone-400 dark:hover:bg-white/[0.08] dark:hover:text-stone-100"
            >
              <GitCompareArrows className="h-3 w-3" />
              {t.compareBtn}
            </button>
          )}
        </div>

        {/* Calm Status Indicator (only a quiet green dot when everything passes) */}
        {plannedCourses.length > 0 &&
          validation.errorCount === 0 &&
          validation.warningCount === 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {isZh ? "毕业与前置规则均已满足" : "All degree rules satisfied"}
            </span>
          )}
      </div>
      )}

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 py-4 sm:px-6">
        <div className="min-w-0 flex-1">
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
            semesterPressure={semesterPressure}
            onCycleSemesterPressure={handleCycleSemesterPressure}
            onUpdateCourseNote={handleUpdateCourseNote}
          />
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

      {replacingContext && (
        <ReplacePlaceholderModal
          locale={locale}
          placeholderCourse={replacingContext.placeholderCourse}
          semesterLabel={replacingContext.semLabel}
          catalog={fullCatalog}
          plannedCodes={plannedCodes}
          totalCredits={wamSummary.credits.total}
          onReplace={(newCode) =>
            handleReplacePlaceholder(replacingContext.itemKey, newCode)
          }
          onClose={() => setReplacingItemKey(null)}
        />
      )}

      {editingAssessmentContext && (
        <AssessmentModal
          locale={locale}
          course={editingAssessmentContext.course}
          semesterLabel={editingAssessmentContext.semLabel}
          initialAssessments={editingAssessmentContext.item.assessments}
          initialCourseScore={editingAssessmentContext.item.score}
          onSave={(assessments, syncedScore) =>
            handleSaveAssessments(
              editingAssessmentContext.itemKey,
              assessments,
              syncedScore
            )
          }
          onClose={() => setEditingAssessmentsKey(null)}
        />
      )}

      {isForecastModalOpen && (
        <WamForecastModal
          locale={locale}
          forecast={wamForecast}
          scenario={forecastScenario}
          onChangeScenario={handleChangeForecastScenario}
          onApplyPredictionsToBoard={handleApplyForecastToBoard}
          onClose={() => setIsForecastModalOpen(false)}
        />
      )}

      {isCloudModalOpen && (
        <CloudSyncModal
          locale={locale}
          user={cloudUser}
          syncStatus={cloudSyncStatus}
          lastSyncedAt={lastSyncedAt}
          syncError={cloudSyncError}
          localWorkspace={workspace}
          pendingConflict={pendingCloudConflict}
          onResolveUseCloud={handleResolveUseCloud}
          onResolveUseLocal={() => {
            void handleResolveUseLocal();
          }}
          onManualSync={() => {
            if (cloudUser) {
              void pushWorkspaceToCloud(cloudUser.id, workspaceRef.current);
            }
          }}
          onSignOut={() => {
            void handleSignOutCloud();
          }}
          onAuthSuccess={(authedUser, mode) => {
            void syncForAuthenticatedUser(authedUser, mode);
          }}
          onClose={() => setIsCloudModalOpen(false)}
        />
      )}

      {isCompareOpen && workspace.plans.length >= 2 && (
        <PlanCompareModal
          locale={locale}
          plans={comparePlanOptions}
          initialPlanAId={activeEntry.id}
          initialPlanBId={
            workspace.plans.find((p) => p.id !== activeEntry.id)?.id ??
            workspace.plans[0].id
          }
          getSemesterLabel={(semesterId) =>
            semesterLabelById.get(semesterId) ?? semesterId
          }
          onClose={() => setIsCompareOpen(false)}
        />
      )}

      {isShareModalOpen && (
        <ShareModal
          locale={locale}
          initialTheme={theme}
          planName={sharedPreview ? sharedPreview.name : activeEntry.name}
          plan={displayPlan}
          visibleSemesters={visibleSemesters}
          courseMap={courseMap}
          summary={wamSummary}
          forecast={wamForecast}
          onClose={() => setIsShareModalOpen(false)}
        />
      )}

      {/* Apple-Style Floating Pill Toast (Zero Layout Shift + Undo Support) */}
      {statusNotice && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <div
            role="status"
            className={`pointer-events-auto flex items-center gap-2.5 rounded-full px-4 py-2 text-xs font-medium shadow-[0_8px_30px_rgba(28,25,23,0.22)] backdrop-blur-md ${
              statusNotice.type === "error"
                ? "bg-rose-600 text-white"
                : "bg-stone-900/95 text-stone-50 dark:border dark:border-white/10 dark:bg-[#262521]/95 dark:text-[#F5F3EE]"
            }`}
          >
            {statusNotice.type === "error" ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : statusNotice.type === "success" ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : null}
            <span>{statusNotice.text}</span>
            {statusNotice.onUndo && (
              <button
                type="button"
                onClick={statusNotice.onUndo}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/25"
              >
                <Undo2 className="h-3 w-3" />
                {statusNotice.undoLabel ?? "Undo"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              aria-label="Dismiss notification"
              className="ml-0.5 rounded-full p-0.5 text-white/60 transition-colors hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <footer className="border-t border-black/[0.06] bg-white/70 px-4 py-3 text-center text-[11px] text-stone-400 dark:border-white/[0.06] dark:bg-[#1A1916]/80 dark:text-stone-500">
        {t.footerDisclaimer}
      </footer>
    </div>
  );
}
