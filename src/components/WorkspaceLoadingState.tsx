"use client";

import clsx from "clsx";
import {
  WalletCards,
  ReceiptText,
  Coins,
  LayoutGrid,
  Loader2,
} from "lucide-react";

export type LoadingWorkspace = "landing" | "daily" | "debts" | "salary";

interface WorkspaceLoadingStateProps {
  workspace?: LoadingWorkspace;
  title?: string;
}

const WORKSPACE_META: Record<
  LoadingWorkspace,
  {
    name: string;
    icon: typeof WalletCards;
    colorClass: string;
    bgPillClass: string;
    glowClass: string;
  }
> = {
  daily: {
    name: "รายรับ-รายจ่าย รายวัน",
    icon: WalletCards,
    colorClass: "text-emerald-400",
    bgPillClass: "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
    glowClass: "bg-emerald-500/15",
  },
  debts: {
    name: "หนี้สินรายเดือน",
    icon: ReceiptText,
    colorClass: "text-rose-400",
    bgPillClass: "bg-rose-500/10 border-rose-500/30 text-rose-400",
    glowClass: "bg-rose-500/15",
  },
  salary: {
    name: "เงินเดือนและการจัดสรร",
    icon: Coins,
    colorClass: "text-indigo-400",
    bgPillClass: "bg-indigo-500/10 border-indigo-500/30 text-indigo-400",
    glowClass: "bg-indigo-500/15",
  },
  landing: {
    name: "หน้าหลัก (Hub)",
    icon: LayoutGrid,
    colorClass: "text-emerald-400",
    bgPillClass: "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
    glowClass: "bg-emerald-500/15",
  },
};

export default function WorkspaceLoadingState({
  workspace = "daily",
  title,
}: WorkspaceLoadingStateProps) {
  const meta = WORKSPACE_META[workspace] || WORKSPACE_META.daily;
  const Icon = meta.icon;
  const displayTitle = title || meta.name;

  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col antialiased"
    >
      {/* Top Header Placeholder */}
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md pt-[env(safe-area-inset-top,0px)]">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              EXPENSE
            </span>
            <div
              className={clsx(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold animate-pulse",
                meta.bgPillClass
              )}
            >
              <Icon size={12} className={meta.colorClass} />
              <span className="max-w-[120px] truncate">{meta.name}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-full bg-slate-800/80 animate-pulse" />
          </div>
        </div>
      </header>

      {/* Main Skeleton Body */}
      <main className="mx-auto flex-1 w-full max-w-md px-4 py-6 space-y-4">
        {/* Active Workspace Transition Card */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-xl backdrop-blur-sm">
          <div
            className={clsx(
              "absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl pointer-events-none animate-pulse",
              meta.glowClass
            )}
          />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className={clsx(
                  "flex h-11 w-11 items-center justify-center rounded-xl border bg-slate-950/70 shadow-md",
                  meta.bgPillClass
                )}
              >
                <Icon size={22} className={meta.colorClass} />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Loader2
                    size={14}
                    className={clsx("animate-spin", meta.colorClass)}
                  />
                  <span className="text-xs font-semibold text-slate-300">
                    กำลังโหลดพื้นที่...
                  </span>
                </div>
                <h2 className="text-base font-bold text-white tracking-wide">
                  {displayTitle}
                </h2>
              </div>
            </div>
          </div>
        </div>

        {/* Pulse Skeleton Blocks */}
        <div className="space-y-3 pt-1">
          {/* Main Card Skeleton */}
          <div className="h-32 rounded-2xl border border-slate-800/80 bg-slate-900/40 p-4 animate-pulse">
            <div className="h-4 w-28 rounded bg-slate-800 mb-3" />
            <div className="h-8 w-44 rounded bg-slate-800/80 mb-3" />
            <div className="flex gap-2">
              <div className="h-6 w-20 rounded bg-slate-800/60" />
              <div className="h-6 w-24 rounded bg-slate-800/60" />
            </div>
          </div>

          {/* Action Row Skeleton */}
          <div className="grid grid-cols-2 gap-3">
            <div className="h-20 rounded-xl border border-slate-800/80 bg-slate-900/30 p-3 animate-pulse">
              <div className="h-4 w-16 rounded bg-slate-800 mb-2" />
              <div className="h-6 w-24 rounded bg-slate-800/70" />
            </div>
            <div className="h-20 rounded-xl border border-slate-800/80 bg-slate-900/30 p-3 animate-pulse">
              <div className="h-4 w-16 rounded bg-slate-800 mb-2" />
              <div className="h-6 w-24 rounded bg-slate-800/70" />
            </div>
          </div>

          {/* List Items Skeleton */}
          <div className="space-y-2 pt-2">
            <div className="h-16 rounded-xl border border-slate-800/60 bg-slate-900/25 p-3 flex items-center justify-between animate-pulse">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-slate-800" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-24 rounded bg-slate-800" />
                  <div className="h-2.5 w-16 rounded bg-slate-800/60" />
                </div>
              </div>
              <div className="h-4 w-16 rounded bg-slate-800" />
            </div>

            <div className="h-16 rounded-xl border border-slate-800/60 bg-slate-900/25 p-3 flex items-center justify-between animate-pulse">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-slate-800" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-28 rounded bg-slate-800" />
                  <div className="h-2.5 w-20 rounded bg-slate-800/60" />
                </div>
              </div>
              <div className="h-4 w-14 rounded bg-slate-800" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
