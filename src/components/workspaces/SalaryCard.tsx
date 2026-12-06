import { Banknote, CheckCircle2, Pencil, Plus } from "lucide-react";
import { formatBaht, formatDayTH, formatMonthTH } from "../../lib/shared";
import type { SalaryView } from "../../lib/workspaces/salary";

interface SalaryCardProps {
  ym: string;
  salary: SalaryView | null;
  isLoading: boolean;
  onEdit: () => void;
}

export default function SalaryCard({ ym, salary, isLoading, onEdit }: SalaryCardProps) {
  if (!salary) {
    return (
      <button
        type="button"
        disabled={isLoading}
        onClick={onEdit}
        className="flex w-full items-center justify-between rounded-2xl border border-dashed border-indigo-500/50 bg-slate-900/70 p-4 text-left hover:border-indigo-500 disabled:opacity-60"
      >
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-indigo-500">ยังไม่ได้บันทึกเงินเดือน{formatMonthTH(ym)}</p>
          <p className="text-[11px] text-slate-400">บันทึกเพื่อเริ่มแบ่งเงินลงกระเป๋า</p>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
          <Plus size={16} />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onEdit}
      className="flex w-full items-center justify-between rounded-2xl border border-indigo-500/40 bg-slate-900/90 p-4 text-left shadow-md hover:border-indigo-500"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-500">
          <Banknote size={18} />
        </span>
        <div className="space-y-0.5">
          <p className="text-[11px] text-slate-400">เงินเดือนรอบนี้ · รับ {formatDayTH(salary.receivedAt)}</p>
          <p className="text-lg font-bold text-white">฿{formatBaht(salary.amount)}</p>
          {salary.incomeTxId !== null && (
            <p className="flex items-center gap-1 text-[10px] text-emerald-400">
              <CheckCircle2 size={11} />
              ลงรายรับในหน้ารายวันแล้ว
            </p>
          )}
        </div>
      </div>
      <Pencil size={15} className="text-slate-500" />
    </button>
  );
}
