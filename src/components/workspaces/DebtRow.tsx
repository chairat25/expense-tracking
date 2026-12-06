"use client";

import clsx from "clsx";
import { CalendarClock, CheckCircle2, Circle, Loader2 } from "lucide-react";
import { formatBaht } from "../../lib/shared";
import { DEBT_CATEGORY_LABEL, debtStatus, type DebtStatus, type DebtView } from "../../lib/workspaces/debts";

const STATUS_LABEL: Record<DebtStatus, string> = {
  paid: "ชำระแล้ว",
  overdue: "เลยกำหนด",
  due_soon: "ใกล้ครบกำหนด",
  upcoming: "รอชำระ",
};

const STATUS_TONE: Record<DebtStatus, string> = {
  paid: "text-emerald-400",
  overdue: "text-rose-400",
  due_soon: "text-amber-400",
  upcoming: "text-slate-400",
};

interface DebtRowProps {
  debt: DebtView;
  ym: string;
  today: string;
  isBusy: boolean;
  onTogglePaid: (debt: DebtView) => void;
  onEdit: (debt: DebtView) => void;
}

export default function DebtRow({ debt, ym, today, isBusy, onTogglePaid, onEdit }: DebtRowProps) {
  const status = debtStatus(debt, ym, today);
  const isPaid = status === "paid";

  return (
    <div className="flex items-center gap-3 p-3.5 transition-colors hover:bg-slate-800/40">
      {/* ห้ามใช้ bg-rose/bg-emerald บน <button>: globals.css บังคับตัวอักษรขาวในธีมสว่าง */}
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onTogglePaid(debt)}
        aria-label={isPaid ? `ยกเลิกการจ่าย ${debt.name}` : `ทำเครื่องหมายจ่ายแล้ว ${debt.name}`}
        className={clsx(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-transform active:scale-95 disabled:opacity-60",
          isPaid
            ? "border-emerald-500/40 bg-slate-800/60 text-emerald-500"
            : "border-rose-500/40 bg-slate-800/60 text-rose-500 hover:bg-slate-800",
        )}
      >
        {isBusy ? <Loader2 size={18} className="animate-spin" /> : isPaid ? <CheckCircle2 size={18} /> : <Circle size={18} />}
      </button>

      <button type="button" onClick={() => onEdit(debt)} className="flex min-w-0 flex-1 items-center justify-between text-left">
        <div className="min-w-0 flex-1">
          <p className={clsx("truncate text-sm font-medium", isPaid ? "text-slate-400 line-through" : "text-slate-200")}>
            {debt.name}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
            <span>{debt.lender || DEBT_CATEGORY_LABEL[debt.category]}</span>
            <span className="flex items-center gap-1 text-amber-300/90">
              <CalendarClock size={11} />
              วันที่ {debt.dueDay}
            </span>
            {debt.remaining !== null && <span>คงเหลือ ฿{formatBaht(debt.remaining)}</span>}
          </div>
        </div>
        <div className="ml-3 flex shrink-0 flex-col items-end">
          <span className={clsx("text-sm font-bold tracking-tight", isPaid ? "text-slate-500" : "text-rose-400")}>
            ฿{formatBaht(debt.monthlyAmount)}
          </span>
          <span className={clsx("mt-0.5 text-[10px] font-semibold", STATUS_TONE[status])}>{STATUS_LABEL[status]}</span>
        </div>
      </button>
    </div>
  );
}
