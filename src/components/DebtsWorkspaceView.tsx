"use client";

import { useCallback, useState } from "react";
import { Plus, ReceiptText } from "lucide-react";
import WorkspaceHeader from "./WorkspaceHeader";
import MonthSwitcher from "./workspaces/MonthSwitcher";
import StatCard from "./workspaces/StatCard";
import ListState from "./workspaces/ListState";
import DebtRow from "./workspaces/DebtRow";
import DebtFormSheet from "./workspaces/DebtFormSheet";
import { FormError } from "./workspaces/FormFields";
import { useAsyncResource } from "./workspaces/useAsyncResource";
import { useMutation } from "./workspaces/useMutation";
import { debtsApi } from "../lib/workspaces/client";
import type { DebtInput, DebtView } from "../lib/workspaces/debts";
import { thisMonthKey, todayKey } from "../lib/shared";

type EditorState = { isOpen: false } | { isOpen: true; debt: DebtView | null };

const CLOSED: EditorState = { isOpen: false };

export default function DebtsWorkspaceView() {
  const [ym, setYm] = useState(thisMonthKey);
  const [editor, setEditor] = useState<EditorState>(CLOSED);
  const { data, error, isLoading, reload } = useAsyncResource(ym, debtsApi.list);
  const mutation = useMutation();
  const today = todayKey();

  const debts = data?.ym === ym ? data.debts : [];
  const summary = data?.ym === ym ? data.summary : null;

  const { clearError } = mutation;
  const closeEditor = useCallback(() => {
    setEditor(CLOSED);
    clearError();
  }, [clearError]);

  const runAndReload = async (key: string, action: () => Promise<unknown>) => {
    const ok = await mutation.run(key, action);
    if (ok) await reload();
    return ok;
  };

  const togglePaid = (debt: DebtView) =>
    runAndReload(`pay-${debt.id}`, () =>
      debt.payment ? debtsApi.unmarkPaid(debt.id, ym) : debtsApi.markPaid(debt.id, ym),
    );

  const saveDebt = async (input: DebtInput) => {
    if (!editor.isOpen) return;
    const target = editor.debt;
    const ok = await runAndReload("save", () =>
      target ? debtsApi.update(target.id, input) : debtsApi.create(input),
    );
    if (ok) setEditor(CLOSED);
  };

  const deleteDebt = async (id: number) => {
    if (!window.confirm("ลบรายการหนี้นี้? (รายจ่ายที่เคยลงไว้ในหน้ารายวันจะยังอยู่)")) return;
    const ok = await runAndReload("save", () => debtsApi.remove(id));
    if (ok) setEditor(CLOSED);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 antialiased selection:bg-rose-500/30">
      <WorkspaceHeader activeWorkspace="debts" />

      <main className="mx-auto max-w-md space-y-4 px-4 py-5 sm:max-w-xl">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
              <ReceiptText size={12} />
              <span>พื้นที่จัดการหนี้สินรายเดือน</span>
            </div>
            <h1 className="text-xl font-bold text-white">หนี้สินและค่างวด</h1>
          </div>
          <button
            type="button"
            onClick={() => setEditor({ isOpen: true, debt: null })}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white shadow-md shadow-rose-600/30 transition-all hover:bg-rose-500 active:scale-95"
          >
            <Plus size={15} />
            <span>เพิ่มรายการ</span>
          </button>
        </div>

        <MonthSwitcher ym={ym} onChange={setYm} />

        <div className="grid grid-cols-3 gap-2">
          <StatCard label="ภาระรวมเดือนนี้" amount={summary?.total ?? 0} toneClass="text-rose-400" />
          <StatCard label="ชำระแล้ว" amount={summary?.paid ?? 0} toneClass="text-emerald-400" />
          <StatCard label="คงเหลือต้องจ่าย" amount={summary?.pending ?? 0} toneClass="text-amber-400" />
        </div>

        {!editor.isOpen && <FormError message={mutation.error} />}

        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              รายการรอบบิลและค่างวด ({debts.length})
            </h2>
            <span className="text-[11px] text-slate-500">
              {summary?.overdueCount ? `เลยกำหนด ${summary.overdueCount} รายการ` : "แตะวงกลมเพื่อบันทึกการจ่าย"}
            </span>
          </div>

          <ListState
            isLoading={isLoading}
            error={error}
            isEmpty={debts.length === 0}
            onRetry={reload}
            empty={
              <div className="space-y-1">
                <p className="text-sm text-slate-300">ยังไม่มีรายการหนี้</p>
                <p className="text-xs text-slate-500">กด “เพิ่มรายการ” เพื่อเริ่มติดตามค่างวดรายเดือน</p>
              </div>
            }
          >
            <div className="divide-y divide-slate-800/80 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 shadow-md">
              {debts.map((debt) => (
                <DebtRow
                  key={debt.id}
                  debt={debt}
                  ym={ym}
                  today={today}
                  isBusy={mutation.pendingKey === `pay-${debt.id}`}
                  onTogglePaid={togglePaid}
                  onEdit={(d) => setEditor({ isOpen: true, debt: d })}
                />
              ))}
            </div>
          </ListState>
        </section>
      </main>

      {editor.isOpen && (
        <DebtFormSheet
          key={editor.debt?.id ?? "new"}
          debt={editor.debt}
          isOpen
          isSaving={mutation.pendingKey === "save"}
          error={mutation.error}
          onClose={closeEditor}
          onSave={saveDebt}
          onDelete={deleteDebt}
        />
      )}
    </div>
  );
}
