import { formatBaht } from "../../lib/shared";
import { percentOf, type PocketView } from "../../lib/workspaces/salary";
import { POCKET_ICON_COMPONENT } from "./pocketIcons";

const MAX_BAR_PERCENT = 100;

interface PocketRowProps {
  pocket: PocketView;
  salary: number;
  onEdit: (pocket: PocketView) => void;
}

export default function PocketRow({ pocket, salary, onEdit }: PocketRowProps) {
  const Icon = POCKET_ICON_COMPONENT[pocket.icon];
  const percent = percentOf(pocket.allocatedAmount, salary);

  return (
    <button
      type="button"
      onClick={() => onEdit(pocket)}
      className="flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:bg-slate-800/40"
    >
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
        style={{ borderColor: `${pocket.color}55`, backgroundColor: `${pocket.color}1a`, color: pocket.color }}
      >
        <Icon size={18} />
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-medium text-slate-200">{pocket.name}</p>
          <span className="shrink-0 text-sm font-bold tracking-tight text-white">฿{formatBaht(pocket.allocatedAmount)}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.min(MAX_BAR_PERCENT, percent)}%`, backgroundColor: pocket.color }}
            />
          </div>
          <span className="w-20 shrink-0 text-right text-[10px] text-slate-400">
            {salary > 0 ? `${percent}%` : "—"}
            {pocket.isWeeklyPool ? " · รายสัปดาห์" : ""}
          </span>
        </div>
      </div>
    </button>
  );
}
