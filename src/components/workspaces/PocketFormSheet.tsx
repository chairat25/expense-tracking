"use client";

import { useState } from "react";
import clsx from "clsx";
import { Loader2, Trash2 } from "lucide-react";
import { formatBaht } from "../../lib/shared";
import { POCKET_COLORS, POCKET_ICONS, type PocketIcon, type PocketView } from "../../lib/workspaces/salary";
import type { PocketDraft } from "../../lib/workspaces/client";
import WorkspaceSheet from "./WorkspaceSheet";
import { Field, FormError, NumberInput, TextInput, Toggle, parseNumber } from "./FormFields";
import { POCKET_ICON_COMPONENT } from "./pocketIcons";

interface PocketFormSheetProps {
  pocket: PocketView | null;
  unallocated: number;
  isSaving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (draft: PocketDraft) => void;
  onDelete: (id: number) => void;
}

export default function PocketFormSheet(props: PocketFormSheetProps) {
  const { pocket, unallocated, isSaving, error, onClose, onSave, onDelete } = props;
  const [name, setName] = useState(pocket?.name ?? "");
  const [amount, setAmount] = useState(pocket ? String(pocket.allocatedAmount) : "");
  const [icon, setIcon] = useState<PocketIcon>(pocket?.icon ?? "wallet");
  const [color, setColor] = useState(pocket?.color ?? POCKET_COLORS[0]);
  const [isWeeklyPool, setIsWeeklyPool] = useState(pocket?.isWeeklyPool ?? false);
  const [localError, setLocalError] = useState<string | null>(null);

  const available = unallocated + (pocket?.allocatedAmount ?? 0);

  const submit = () => {
    const value = parseNumber(amount);
    if (!name.trim()) {
      setLocalError("กรุณากรอกชื่อกระเป๋า");
      return;
    }
    if (value === null || value < 0) {
      setLocalError("จำนวนเงินต้องไม่ติดลบ");
      return;
    }
    setLocalError(null);
    onSave({ name: name.trim(), allocatedAmount: value, icon, color, isWeeklyPool });
  };

  return (
    <WorkspaceSheet
      title={pocket ? "แก้ไขกระเป๋า" : "เพิ่มกระเป๋า"}
      isOpen
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          {pocket && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => onDelete(pocket.id)}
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
      <Field label="ชื่อกระเป๋า">
        <TextInput value={name} onChange={setName} placeholder="เช่น ค่าใช้จ่ายจำเป็น" autoFocus maxLength={80} />
      </Field>
      <Field label="จำนวนเงินที่จัดสรร" hint={`ยังจัดสรรได้อีก ฿${formatBaht(Math.max(0, available))}`}>
        <NumberInput value={amount} onChange={setAmount} placeholder="0" />
      </Field>
      <Field label="ไอคอนและสี">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {POCKET_ICONS.map((key) => {
              const Icon = POCKET_ICON_COMPONENT[key];
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={key}
                  onClick={() => setIcon(key)}
                  className={clsx(
                    "flex h-9 w-9 items-center justify-center rounded-lg border",
                    icon === key ? "border-indigo-500 bg-slate-800 text-indigo-500" : "border-slate-800 bg-slate-950 text-slate-400",
                  )}
                >
                  <Icon size={16} />
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            {POCKET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`สี ${c}`}
                onClick={() => setColor(c)}
                className={clsx("h-7 w-7 rounded-full border-2", color === c ? "border-white" : "border-transparent")}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
      </Field>
      <Toggle
        label="ใช้เป็นงบรายสัปดาห์"
        hint="กระเป๋าที่ใช้แบ่งเป็นซองใช้จ่ายรายสัปดาห์"
        checked={isWeeklyPool}
        onChange={setIsWeeklyPool}
      />
      <FormError message={localError ?? error} />
    </WorkspaceSheet>
  );
}
