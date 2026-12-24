import type { MultiPlanWorkspace } from "./types";
import { parseWorkspace } from "./storage";
import { getSupabaseClient } from "./supabase";

export type CloudSyncStatus = "idle" | "syncing" | "synced" | "error";

export interface CloudWorkspaceRecord {
  workspace: MultiPlanWorkspace;
  updatedAt: string;
}

const TABLE_NAME = "user_workspaces";

/**
 * The whole MultiPlanWorkspace is persisted as one JSONB payload, so newer
 * optional fields (per-course `note`, per-semester `semesterPressure`, slot
 * limits, waivers…) sync automatically once they live on DegreePlan. Incoming
 * cloud payloads are always re-hydrated through `parseWorkspace`, which keeps
 * those fields and sanitises anything malformed.
 */

export function hasMeaningfulWorkspaceData(
  workspace: MultiPlanWorkspace
): boolean {
  return workspace.plans.some(
    (entry) =>
      entry.plan.plannedCourses.length > 0 ||
      entry.plan.customCourses.length > 0
  );
}

export function countWorkspaceCourses(workspace: MultiPlanWorkspace): number {
  return workspace.plans.reduce(
    (sum, entry) => sum + entry.plan.plannedCourses.length,
    0
  );
}

export function serializeWorkspaceForCompare(
  workspace: MultiPlanWorkspace
): string {
  return JSON.stringify(workspace);
}

export async function fetchCloudWorkspace(
  userId: string
): Promise<{ data: CloudWorkspaceRecord | null; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: null, error: "Cloud sync is not configured." };
  }

  const { data, error } = await supabase
    .from(TABLE_NAME)
    .select("workspace, updated_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }

  if (!data) {
    return { data: null, error: null };
  }

  const parsed = parseWorkspace(data.workspace);
  if (!parsed) {
    return { data: null, error: "Cloud workspace payload is invalid." };
  }

  return {
    data: {
      workspace: parsed,
      updatedAt:
        typeof data.updated_at === "string"
          ? data.updated_at
          : new Date().toISOString(),
    },
    error: null,
  };
}

export async function saveCloudWorkspace(
  userId: string,
  workspace: MultiPlanWorkspace
): Promise<{ updatedAt: string | null; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { updatedAt: null, error: "Cloud sync is not configured." };
  }

  const updatedAt = new Date().toISOString();
  const { error } = await supabase.from(TABLE_NAME).upsert(
    {
      user_id: userId,
      workspace,
      updated_at: updatedAt,
    },
    { onConflict: "user_id" }
  );

  if (error) {
    return { updatedAt: null, error: error.message };
  }

  return { updatedAt, error: null };
}
