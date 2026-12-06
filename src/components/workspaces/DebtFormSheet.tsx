"use client";

import { useState } from "react";
import clsx from "clsx";
import { Loader2, Trash2 } from "lucide-react";
import {
  DEBT_CATEGORIES,
  DEBT_CATEGORY_LABEL,
  type DebtCategory,
  type DebtInput,
  type DebtView,
} from "../../lib/workspaces/debts";
import WorkspaceSheet from "./WorkspaceSheet";
import { Field, FormError, NumberInput, TextInput, Toggle, parseNumber } from "./FormFields";

interface DebtFormSheetProps {
  debt: DebtView | null; // null = สร้างใหม่
  isOpen: boolean;
  isSaving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (input: DebtInput) => void;
  onDelete: (id: number) => void;
}

type Draft = {
  name: string;
  lender: string;
  category: DebtCategory;
  monthlyAmount: string;
  totalAmount: string;
  dueDay: string;
  recordExpense: boolean;
};

function draftOf(debt: DebtView | null): Draft {
  return {
    name: debt?.name ?? "",
    lender: debt?.lender ?? "",
    category: debt?.category ?? "installment",
    monthlyAmount: debt ? String(debt.monthlyAmount) : "",
    totalAmount: debt?.totalAmount != null ? String(debt.totalAmount) : "",
    dueDay: debt ? String(debt.dueDay) : "1",
    recordExpense: debt?.recordExpense ?? true,
  };
}

function validate(draft: Draft): { input: DebtInput } | { error: string } {
  const monthlyAmount = parseNumber(draft.monthlyAmount);
  const dueDay = parseNumber(draft.dueDay);
  const totalAmount = parseNumber(draft.totalAmount);
  if (!draft.name.trim()) return { error: "กรุณากรอกชื่อรายการ" };
  if (monthlyAmount === null || monthlyAmount <= 0) return { error: "ยอดต่อเดือนต้องมากกว่า 0" };
  if (dueDay === null || !Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
    return { error: "วันครบกำหนดต้องอยู่ระหว่าง 1-31" };
  }
  if (totalAmount !== null && totalAmount < 0) return { error: "ยอดหนี้คงเหลือต้องไม่ติดลบ" };
  return {
    input: {
      name: draft.name.trim(),
      lender: draft.lender.trim(),
      category: draft.category,
      monthlyAmount,
      totalAmount,
      dueDay,
      recordExpense: draft.recordExpense,
    },
  };
}

export default function DebtFormSheet(props: DebtFormSheetProps) {
  const { debt, isOpen, isSaving, error, onClose, onSave, onDelete } = props;
  const [draft, setDraft] = useState<Draft>(() => draftOf(debt));
  const [localError, setLocalError] = useState<string | null>(null);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  const selectCategory = (category: DebtCategory) =>
    setDraft((prev) => ({
      ...prev,
      category,
      // บัตรเครดิต: รายการย่อยลงหน้ารายวันไปแล้ว ไม่ควรลงซ้ำตอนจ่ายบิล
      recordExpense: debt ? prev.recordExpense : category !== "credit_card",
    }));

  const submit = () => {
    const result = validate(draft);
    if ("error" in result) {
      setLocalError(result.error);
      return;
    }
    setLocalError(null);
    onSave(result.input);
  };

  return (
    <WorkspaceSheet
      title={debt ? "แก้ไขรายการหนี้" : "เพิ่มรายการหนี้"}
      isOpen={isOpen}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          {debt && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => onDelete(debt.id)}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-rose-500/40 px-3 text-xs font-semibold text-rose-500 hover:bg-slate-800 disabled:opacity-50"
            >
              <Trash2 size={14} />
              ลบ
            </button>
          )}
          <button
            type="submit"
            disabled={isSaving}
            className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-60"
          >
            {isSaving && <Loader2 size={14} className="animate-spin" />}
            บันทึก
          </button>
        </>
      }
    >
      <Field label="ชื่อรายการ">
        <TextInput value={draft.name} onChange={(v) => set("name", v)} placeholder="เช่น ค่างวดรถยนต์" autoFocus maxLength={100} />
      </Field>
      <Field label="เจ้าหนี้ / ผู้ให้บริการ">
        <TextInput value={draft.lender} onChange={(v) => set("lender", v)} placeholder="เช่น ธนาคาร, KTC" maxLength={100} />
      </Field>
      <Field label="ประเภท">
        <div className="grid grid-cols-2 gap-1.5">
          {DEBT_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => selectCategory(c)}
              className={clsx(
                "rounded-lg border px-2 py-1.5 text-xs font-medium",
                draft.category === c
                  ? "border-rose-500 bg-slate-800 font-semibold text-rose-500"
                  : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200",
              )}
            >
              {DEBT_CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="ยอดต่อเดือน">
          <NumberInput value={draft.monthlyAmount} onChange={(v) => set("monthlyAmount", v)} placeholder="0" />
        </Field>
        <Field label="ครบกำหนดทุกวันที่">
          <NumberInput value={draft.dueDay} onChange={(v) => set("dueDay", v)} isMoney={false} min={1} max={31} />
        </Field>
      </div>
      <Field label="ยอดหนี้คงเหลือทั้งหมด (ไม่บังคับ)" hint="ใส่เพื่อดูยอดคงเหลือลดลงทุกครั้งที่จ่าย">
        <NumberInput value={draft.totalAmount} onChange={(v) => set("totalAmount", v)} placeholder="เว้นว่างได้" />
      </Field>
      <Toggle
        label="ลงเป็นรายจ่ายในหน้ารายวันเมื่อกดจ่าย"
        hint="ปิดไว้ถ้ารายการย่อยถูกลงไปแล้ว (เช่น บัตรเครดิต) เพื่อไม่ให้นับซ้ำ"
        checked={draft.recordExpense}
        onChange={(v) => set("recordExpense", v)}
      />
      <FormError message={localError ?? error} />
    </WorkspaceSheet>
  );
}
