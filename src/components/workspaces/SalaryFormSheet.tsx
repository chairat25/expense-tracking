"use client";

import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { formatMonthTH, todayKey } from "../../lib/shared";
import type { SalaryUpsert, SalaryView } from "../../lib/workspaces/salary";
import WorkspaceSheet from "./WorkspaceSheet";
import { Field, FormError, NumberInput, TextInput, Toggle, parseNumber } from "./FormFields";

interface SalaryFormSheetProps {
  ym: string;
  salary: SalaryView | null;
  defaultSalary: number;
  isSaving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: SalaryUpsert) => void;
  onDelete: () => void;
}

function defaultReceivedAt(ym: string): string {
  const today = todayKey();
  return today.startsWith(`${ym}-`) ? today : `${ym}-01`;
}

export default function SalaryFormSheet(props: SalaryFormSheetProps) {
  const { ym, salary, defaultSalary, isSaving, error, onClose, onSave, onDelete } = props;
  const [amount, setAmount] = useState(() => {
    const initial = salary?.amount ?? defaultSalary;
    return initial > 0 ? String(initial) : "";
  });
  const [receivedAt, setReceivedAt] = useState(salary?.receivedAt ?? defaultReceivedAt(ym));
  const [note, setNote] = useState(salary?.note ?? "");
  const [recordIncome, setRecordIncome] = useState(salary ? salary.incomeTxId !== null : true);
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = () => {
    const value = parseNumber(amount);
    if (value === null || value <= 0) {
      setLocalError("จำนวนเงินต้องมากกว่า 0");
      return;
    }
    if (!receivedAt.startsWith(`${ym}-`)) {
      setLocalError(`วันที่รับเงินต้องอยู่ใน${formatMonthTH(ym)}`);
      return;
    }
    setLocalError(null);
    onSave({ ym, amount: value, receivedAt, note: note.trim(), recordIncome });
  };

  return (
    <WorkspaceSheet
      title={`เงินเดือน ${formatMonthTH(ym)}`}
      isOpen
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          {salary && (
            <button
              type="button"
              disabled={isSaving}
              onClick={onDelete}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-rose-500/40 px-3 text-xs font-semibold text-rose-500 hover:bg-slate-800 disabled:opacity-50"
            >
              <Trash2 size={14} />
              ลบ
            </button>
          )}
          <button
            type="submit"
            disabled={isSaving}
            className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {isSaving && <Loader2 size={14} className="animate-spin" />}
            บันทึก
          </button>
        </>
      }
    >
      <Field label="จำนวนเงินเดือน (สุทธิ)">
        <NumberInput value={amount} onChange={setAmount} placeholder="0" />
      </Field>
      <Field label="วันที่รับเงิน">
        <TextInput type="date" value={receivedAt} onChange={setReceivedAt} />
      </Field>
      <Field label="หมายเหตุ">
        <TextInput value={note} onChange={setNote} placeholder="เช่น รวมโบนัส" maxLength={300} />
      </Field>
      <Toggle
        label="ลงเป็นรายรับในหน้ารายวัน"
        hint="แก้/ลบเงินเดือนที่นี่ รายรับในหน้ารายวันจะเปลี่ยนตาม"
        checked={recordIncome}
        onChange={setRecordIncome}
      />
      <FormError message={localError ?? error} />
    </WorkspaceSheet>
  );
}
