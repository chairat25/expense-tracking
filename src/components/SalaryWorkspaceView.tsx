"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Coins, Copy, Plus } from "lucide-react";
import WorkspaceHeader from "./WorkspaceHeader";
import MonthSwitcher from "./workspaces/MonthSwitcher";
import StatCard from "./workspaces/StatCard";
import ListState from "./workspaces/ListState";
import SalaryCard from "./workspaces/SalaryCard";
import SalaryFormSheet from "./workspaces/SalaryFormSheet";
import PocketFormSheet from "./workspaces/PocketFormSheet";
import PocketRow from "./workspaces/PocketRow";
import { FormError } from "./workspaces/FormFields";
import { useAsyncResource } from "./workspaces/useAsyncResource";
import { useMutation } from "./workspaces/useMutation";
import { debtsApi, salaryApi, type PocketDraft } from "../lib/workspaces/client";
import { summarizeSalary, type PocketView, type SalaryUpsert } from "../lib/workspaces/salary";
import { formatBaht, formatMonthTH, shiftMonth, thisMonthKey } from "../lib/shared";

type Editor =
  | { kind: "none" }
  | { kind: "salary" }
  | { kind: "pocket"; pocket: PocketView | null };

const NONE: Editor = { kind: "none" };

/** โหลดเงินเดือน + ภาระหนี้เดือนเดียวกัน — หนี้โหลดไม่ได้ไม่ทำให้หน้าพัง */
async function loadSalaryWorkspace(ym: string) {
  const [month, debts] = await Promise.all([
    salaryApi.get(ym),
    debtsApi.list(ym).catch(() => null),
  ]);
  return { ...month, debtsTotal: debts?.summary.total ?? null };
}

export default function SalaryWorkspaceView() {
  const [ym, setYm] = useState(thisMonthKey);
  const [editor, setEditor] = useState<Editor>(NONE);
  const { data, error, isLoading, reload } = useAsyncResource(ym, loadSalaryWorkspace);
  const mutation = useMutation();

  const current = data?.ym === ym ? data : null;
  const pockets = current?.pockets ?? [];
  const salaryAmount = current?.salary?.amount ?? 0;
  const summary = summarizeSalary(salaryAmount, pockets);
  const prevYm = shiftMonth(ym, -1);

  const { clearError } = mutation;
  const closeEditor = useCallback(() => {
    setEditor(NONE);
    clearError();
  }, [clearError]);

  const runAndClose = async (key: string, action: () => Promise<unknown>) => {
    const ok = await mutation.run(key, action);
    if (!ok) return;
    setEditor(NONE);
    await reload();
  };

  const saveSalary = (input: SalaryUpsert) => runAndClose("save", () => salaryApi.save(input));

  const deleteSalary = () => {
    if (!window.confirm("ลบเงินเดือนของเดือนนี้? (รายรับที่ลงไว้ในหน้ารายวันจะถูกลบด้วย)")) return;
    void runAndClose("save", () => salaryApi.remove(ym));
  };

  const savePocket = (draft: PocketDraft) => {
    if (editor.kind !== "pocket") return;
    const target = editor.pocket;
    void runAndClose("save", () =>
      target ? salaryApi.updatePocket(target.id, draft) : salaryApi.createPocket(ym, draft),
    );
  };

  const deletePocket = (id: number) => {
    if (!window.confirm("ลบกระเป๋านี้?")) return;
    void runAndClose("save", () => salaryApi.removePocket(id));
  };

  const copyFromPrevMonth = () =>
    runAndClose("copy", () => salaryApi.copyPockets(prevYm, ym));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 antialiased selection:bg-indigo-500/30">
      <WorkspaceHeader activeWorkspace="salary" />

      <main className="mx-auto max-w-md space-y-4 px-4 py-5 sm:max-w-xl">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-300">
              <Coins size={12} />
              <span>พื้นที่จัดการเงินเดือนและการจัดสรร</span>
            </div>
            <h1 className="text-xl font-bold text-white">เงินเดือนและ Pocket</h1>
          </div>
          <button
            type="button"
            onClick={() => setEditor({ kind: "pocket", pocket: null })}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white shadow-md shadow-indigo-600/30 transition-all hover:bg-indigo-500 active:scale-95"
          >
            <Plus size={15} />
            <span>เพิ่ม Pocket</span>
          </button>
        </div>

        <MonthSwitcher ym={ym} onChange={setYm} />

        <SalaryCard
          ym={ym}
          salary={current?.salary ?? null}
          isLoading={isLoading && !current}
          onEdit={() => setEditor({ kind: "salary" })}
        />

        <div className="grid grid-cols-3 gap-2">
          <StatCard label="จัดสรรลงกระเป๋า" amount={summary.allocated} toneClass="text-emerald-400" />
          <StatCard
            label={summary.isOverAllocated ? "จัดสรรเกิน" : "ยังไม่จัดสรร"}
            amount={summary.unallocated}
            toneClass={summary.isOverAllocated ? "text-rose-400" : "text-slate-200"}
          />
          <Link href="/debts" className="group block">
            <div className="space-y-1 rounded-xl border border-slate-800 bg-slate-900/90 p-3 group-hover:border-rose-500/40">
              <span className="flex items-center gap-0.5 text-[10px] font-medium text-slate-400">
                ภาระหนี้เดือนนี้
                <ArrowUpRight size={10} />
              </span>
              <span className="block truncate text-xs font-bold text-rose-400 sm:text-sm">
                {current?.debtsTotal == null ? "—" : `฿${formatBaht(current.debtsTotal)}`}
              </span>
            </div>
          </Link>
        </div>

        {editor.kind === "none" && <FormError message={mutation.error} />}

        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              กระเป๋าและซองงบประมาณ ({pockets.length})
            </h2>
            <span className="text-[11px] text-slate-500">แตะเพื่อแก้ไข</span>
          </div>

          <ListState
            isLoading={isLoading}
            error={error}
            isEmpty={pockets.length === 0}
            onRetry={reload}
            empty={
              <div className="space-y-3">
                <div className="space-y-1">
                  <p className="text-sm text-slate-300">ยังไม่มีกระเป๋าของ{formatMonthTH(ym)}</p>
                  <p className="text-xs text-slate-500">สร้างใหม่ หรือคัดลอกแผนจาก{formatMonthTH(prevYm)}</p>
                </div>
                <button
                  type="button"
                  disabled={mutation.isPending}
                  onClick={copyFromPrevMonth}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white disabled:opacity-50"
                >
                  <Copy size={12} />
                  คัดลอกจากเดือนก่อน
                </button>
              </div>
            }
          >
            <div className="divide-y divide-slate-800/80 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 shadow-md">
              {pockets.map((pocket) => (
                <PocketRow
                  key={pocket.id}
                  pocket={pocket}
                  salary={salaryAmount}
                  onEdit={(p) => setEditor({ kind: "pocket", pocket: p })}
                />
              ))}
            </div>
          </ListState>
        </section>
      </main>

      {editor.kind === "salary" && (
        <SalaryFormSheet
          ym={ym}
          salary={current?.salary ?? null}
          defaultSalary={current?.defaultSalary ?? 0}
          isSaving={mutation.pendingKey === "save"}
          error={mutation.error}
          onClose={closeEditor}
          onSave={saveSalary}
          onDelete={deleteSalary}
        />
      )}

      {editor.kind === "pocket" && (
        <PocketFormSheet
          key={editor.pocket?.id ?? "new"}
          pocket={editor.pocket}
          unallocated={summary.unallocated}
          isSaving={mutation.pendingKey === "save"}
          error={mutation.error}
          onClose={closeEditor}
          onSave={savePocket}
          onDelete={deletePocket}
        />
      )}
    </div>
  );
}
