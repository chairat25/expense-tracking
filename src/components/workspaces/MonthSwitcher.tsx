"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatMonthTH, shiftMonth, thisMonthKey } from "../../lib/shared";

interface MonthSwitcherProps {
  ym: string;
  onChange: (ym: string) => void;
}

export default function MonthSwitcher({ ym, onChange }: MonthSwitcherProps) {
  const isCurrent = ym === thisMonthKey();
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-1.5 py-1">
      <button
        type="button"
        aria-label="เดือนก่อนหน้า"
        onClick={() => onChange(shiftMonth(ym, -1))}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
      >
        <ChevronLeft size={16} />
      </button>
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-slate-100">{formatMonthTH(ym)}</span>
        {!isCurrent && (
          <button
            type="button"
            onClick={() => onChange(thisMonthKey())}
            className="rounded-md border border-slate-700 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 hover:text-white"
          >
            เดือนนี้
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label="เดือนถัดไป"
        onClick={() => onChange(shiftMonth(ym, 1))}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
