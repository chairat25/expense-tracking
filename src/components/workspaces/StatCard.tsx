import clsx from "clsx";
import { formatBaht } from "../../lib/shared";

interface StatCardProps {
  label: string;
  amount: number;
  toneClass: string;
}

export default function StatCard({ label, amount, toneClass }: StatCardProps) {
  return (
    <div className="space-y-1 rounded-xl border border-slate-800 bg-slate-900/90 p-3">
      <span className="block text-[10px] font-medium text-slate-400">{label}</span>
      <span className={clsx("block truncate text-xs font-bold sm:text-sm", toneClass)}>
        {amount < 0 ? "-" : ""}฿{formatBaht(Math.abs(amount))}
      </span>
    </div>
  );
}
