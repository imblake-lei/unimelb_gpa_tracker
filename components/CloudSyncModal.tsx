"use client";

import { useEffect, useState } from "react";
import {
  X,
  Cloud,
  CloudOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogOut,
  RefreshCw,
  Eye,
  EyeOff,
  ShieldCheck,
  HardDrive,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import type { MultiPlanWorkspace } from "@/lib/types";
import type { Locale } from "@/lib/i18n";
import {
  countWorkspaceCourses,
  type CloudSyncStatus,
  type CloudWorkspaceRecord,
} from "@/lib/cloudSync";
import { getSupabaseClient } from "@/lib/supabase";

interface CloudSyncModalProps {
  locale: Locale;
  user: User | null;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  localWorkspace: MultiPlanWorkspace;
  pendingConflict: CloudWorkspaceRecord | null;
  onResolveUseCloud: () => void;
  onResolveUseLocal: () => void;
  onManualSync: () => void;
  onSignOut: () => void;
  onAuthSuccess: (user: User, mode: "signin" | "signup") => void;
  onClose: () => void;
}

function formatSyncTime(iso: string | null, isZh: boolean): string {
  if (!iso) return isZh ? "尚未同步" : "Not synced yet";
  try {
    const date = new Date(iso);
    return date.toLocaleString(isZh ? "zh-CN" : "en-AU", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function translateAuthError(message: string, isZh: boolean): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return isZh
      ? "邮箱或密码不正确，请检查后重试。"
      : "Invalid email or password. Please try again.";
  }
  if (lower.includes("user already registered")) {
    return isZh
      ? "该邮箱已注册，请直接切换到「登录」。"
      : "This email is already registered. Switch to Sign In instead.";
  }
  if (lower.includes("password should be at least")) {
    return isZh
      ? "密码长度至少需要 6 位。"
      : "Password must be at least 6 characters.";
  }
  if (lower.includes("email not confirmed")) {
    return isZh
      ? "该邮箱尚未验证，请检查收件箱中的确认邮件（或在 Supabase 关闭邮箱验证）。"
      : "Email not confirmed yet. Check your inbox or disable email confirmation in Supabase.";
  }
  if (lower.includes("invalid email") || lower.includes("unable to validate email")) {
    return isZh ? "请输入有效的邮箱地址。" : "Please enter a valid email address.";
  }
  if (lower.includes("rate limit")) {
    return isZh
      ? "操作过于频繁，请稍等片刻再试。"
      : "Too many attempts. Please wait a moment and try again.";
  }
  return message;
}

export function CloudSyncModal({
  locale,
  user,
  syncStatus,
  lastSyncedAt,
  syncError,
  localWorkspace,
  pendingConflict,
  onResolveUseCloud,
  onResolveUseLocal,
  onManualSync,
  onSignOut,
  onAuthSuccess,
  onClose,
}: CloudSyncModalProps) {
  const isZh = locale === "zh";
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pendingConflict) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, pendingConflict]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setInfoMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setFormError(
        isZh ? "请输入有效的邮箱地址。" : "Please enter a valid email address."
      );
      return;
    }
    if (password.length < 6) {
      setFormError(
        isZh
          ? "密码长度至少需要 6 位。"
          : "Password must be at least 6 characters."
      );
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setFormError(
        isZh ? "云同步尚未配置。" : "Cloud sync is not configured."
      );
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setFormError(translateAuthError(error.message, isZh));
          return;
        }
        if (data.user) {
          onAuthSuccess(data.user, "signin");
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setFormError(translateAuthError(error.message, isZh));
          return;
        }
        if (data.session && data.user) {
          onAuthSuccess(data.user, "signup");
        } else {
          // Email confirmation is still enabled on the Supabase project
          setInfoMessage(
            isZh
              ? "账号已创建！请前往邮箱点击验证链接后再登录。"
              : "Account created! Please click the confirmation link in your email, then sign in."
          );
          setMode("signin");
        }
      }
    } catch {
      setFormError(
        isZh
          ? "网络请求失败，请检查网络连接后重试。"
          : "Network error. Please check your connection and try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const localCourseCount = countWorkspaceCourses(localWorkspace);
  const cloudCourseCount = pendingConflict
    ? countWorkspaceCourses(pendingConflict.workspace)
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={() => {
        if (!pendingConflict) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-black/[0.08] bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#1E1D1A] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#094183]/10 text-[#094183] dark:bg-[#60A5FA]/15 dark:text-[#7CB4FF]">
              <Cloud className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-[#F5F3EE]">
                {pendingConflict
                  ? isZh
                    ? "检测到本地与云端均有课表"
                    : "Choose Which Plans to Keep"
                  : user
                    ? isZh
                      ? "云同步账号"
                      : "Cloud Sync"
                    : mode === "signin"
                      ? isZh
                        ? "登录云同步"
                        : "Sign In to Cloud Sync"
                      : isZh
                        ? "注册新账号"
                        : "Create Cloud Account"}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {pendingConflict
                  ? isZh
                    ? "请选择要保留哪一份数据，避免误覆盖"
                    : "Select which copy to keep so nothing is lost"
                  : user
                    ? user.email
                    : isZh
                      ? "登录一次长期保持，换设备/浏览器自动同步"
                      : "Sign in once to sync plans across devices"}
              </p>
            </div>
          </div>
          {!pendingConflict && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-600 dark:hover:bg-white/[0.08] dark:hover:text-stone-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-5">
          {pendingConflict ? (
            <div className="flex flex-col gap-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#094183]/20 bg-[#094183]/[0.03] p-3.5 dark:border-[#60A5FA]/25 dark:bg-[#60A5FA]/[0.07]">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#094183] dark:text-[#7CB4FF]">
                    <Cloud className="h-3.5 w-3.5" />
                    {isZh ? "云端存档" : "Cloud Copy"}
                  </div>
                  <p className="mt-2 text-lg font-bold tabular-nums text-stone-900 dark:text-[#F5F3EE]">
                    {pendingConflict.workspace.plans.length}{" "}
                    <span className="text-xs font-normal text-stone-500 dark:text-stone-400">
                      {isZh ? "个方案" : "plans"}
                    </span>
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {cloudCourseCount} {isZh ? "门已排课程" : "planned courses"}
                  </p>
                  <p className="mt-1.5 text-[11px] text-stone-400 dark:text-stone-500">
                    {formatSyncTime(pendingConflict.updatedAt, isZh)}
                  </p>
                </div>

                <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
                    <HardDrive className="h-3.5 w-3.5" />
                    {isZh ? "当前浏览器" : "This Device"}
                  </div>
                  <p className="mt-2 text-lg font-bold tabular-nums text-stone-900 dark:text-[#F5F3EE]">
                    {localWorkspace.plans.length}{" "}
                    <span className="text-xs font-normal text-stone-500 dark:text-stone-400">
                      {isZh ? "个方案" : "plans"}
                    </span>
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {localCourseCount} {isZh ? "门已排课程" : "planned courses"}
                  </p>
                  <p className="mt-1.5 text-[11px] text-stone-400 dark:text-stone-500">
                    {isZh ? "当前页面数据" : "Current local draft"}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={onResolveUseCloud}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#094183] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#073266]"
                >
                  <Cloud className="h-4 w-4" />
                  {isZh
                    ? "使用云端存档（推荐）"
                    : "Use Cloud Copy (Recommended)"}
                </button>
                <button
                  type="button"
                  onClick={onResolveUseLocal}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-stone-200 dark:hover:bg-white/[0.08]"
                >
                  <HardDrive className="h-4 w-4 text-stone-500 dark:text-stone-400" />
                  {isZh
                    ? "保留当前设备课表并覆盖云端"
                    : "Keep This Device & Overwrite Cloud"}
                </button>
              </div>
            </div>
          ) : user ? (
            <div className="flex flex-col gap-4">
              <div className="rounded-xl border border-black/[0.06] bg-stone-50/80 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    {isZh ? "同步状态" : "Sync Status"}
                  </span>
                  {syncStatus === "syncing" ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#094183] dark:text-[#7CB4FF]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {isZh ? "正在同步..." : "Syncing..."}
                    </span>
                  ) : syncStatus === "error" ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                      <CloudOff className="h-3.5 w-3.5" />
                      {isZh ? "同步失败" : "Sync Error"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isZh ? "已自动同步" : "Synced"}
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-black/[0.05] pt-2.5 text-xs dark:border-white/[0.06]">
                  <span className="text-stone-500 dark:text-stone-400">
                    {isZh ? "上次同步时间" : "Last synced"}
                  </span>
                  <span className="font-medium tabular-nums text-stone-700 dark:text-stone-200">
                    {formatSyncTime(lastSyncedAt, isZh)}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-stone-500 dark:text-stone-400">
                    {isZh ? "已同步方案" : "Plans synced"}
                  </span>
                  <span className="font-medium tabular-nums text-stone-700 dark:text-stone-200">
                    {localWorkspace.plans.length}{" "}
                    {isZh ? "个方案" : "plans"} · {localCourseCount}{" "}
                    {isZh ? "门课" : "courses"}
                  </span>
                </div>
              </div>

              {syncError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{syncError}</span>
                </div>
              )}

              <div className="flex items-center gap-2 text-[11px] text-stone-400 dark:text-stone-500">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {isZh
                    ? "登录状态已在本浏览器长期保存，下次打开自动同步。"
                    : "Session is persisted in this browser — no need to sign in again."}
                </span>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onManualSync}
                  disabled={syncStatus === "syncing"}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-50 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-stone-200 dark:hover:bg-white/[0.08]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      syncStatus === "syncing" ? "animate-spin" : ""
                    }`}
                  />
                  {isZh ? "立即同步" : "Sync Now"}
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {isZh ? "退出登录" : "Sign Out"}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              {/* Sign In / Sign Up Switcher */}
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 dark:bg-white/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setFormError(null);
                    setInfoMessage(null);
                  }}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
                    mode === "signin"
                      ? "bg-white text-[#094183] shadow-2xs dark:bg-[#2A2925] dark:text-[#7CB4FF]"
                      : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                  }`}
                >
                  {isZh ? "登录已有账号" : "Sign In"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setFormError(null);
                    setInfoMessage(null);
                  }}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
                    mode === "signup"
                      ? "bg-white text-[#094183] shadow-2xs dark:bg-[#2A2925] dark:text-[#7CB4FF]"
                      : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                  }`}
                >
                  {isZh ? "注册新账号" : "Create Account"}
                </button>
              </div>

              {formError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {infoMessage && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{infoMessage}</span>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {isZh ? "邮箱" : "Email"}
                </label>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-base text-stone-900 placeholder:text-xs placeholder:text-stone-400 focus:border-[#094183] focus:outline-none dark:border-white/[0.1] dark:bg-[#252420] dark:text-[#F5F3EE] dark:placeholder:text-stone-500 dark:focus:border-[#60A5FA] sm:py-2 sm:text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {isZh ? "密码" : "Password"}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete={
                      mode === "signin" ? "current-password" : "new-password"
                    }
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setFormError(null);
                    }}
                    placeholder={
                      isZh ? "至少 6 位密码" : "At least 6 characters"
                    }
                    className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-3 pr-10 text-base text-stone-900 placeholder:text-xs placeholder:text-stone-400 focus:border-[#094183] focus:outline-none dark:border-white/[0.1] dark:bg-[#252420] dark:text-[#F5F3EE] dark:placeholder:text-stone-500 dark:focus:border-[#60A5FA] sm:py-2 sm:text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#094183] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#073266] disabled:opacity-60 dark:bg-[#1D5BB8] dark:hover:bg-[#2563EB]"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === "signin"
                  ? isZh
                    ? "登录并自动保持"
                    : "Sign In & Stay Signed In"
                  : isZh
                    ? "注册并同步当前课表"
                    : "Create Account & Sync"}
              </button>

              <p className="text-center text-[11px] leading-relaxed text-stone-400 dark:text-stone-500">
                {isZh
                  ? "每个账号的数据均严格隔离，只有你自己能读写。不登录也可继续纯本地使用。"
                  : "Your plans are isolated per account with row-level security. Local-only use always stays free."}
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
