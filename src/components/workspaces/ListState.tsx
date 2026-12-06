import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

interface ListStateProps {
  isLoading: boolean;
  error: string | null;
  isEmpty: boolean;
  onRetry: () => void;
  empty: ReactNode;
  children: ReactNode;
}

/** สถานะร่วมของรายการใน workspace: โหลด / error / ว่าง / มีข้อมูล */
export default function ListState({ isLoading, error, isEmpty, onRetry, empty, children }: ListStateProps) {
  if (error && isEmpty) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/5 p-6 text-center">
        <AlertCircle size={20} className="text-rose-400" />
        <p className="text-xs text-rose-500">{error}</p>
        <button type="button" onClick={onRetry} className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:text-white">
          <RefreshCw size={12} />
          ลองใหม่
        </button>
      </div>
    );
  }
  if (isLoading && isEmpty) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-xs text-slate-400">
        <Loader2 size={16} className="animate-spin" />
        กำลังโหลด...
      </div>
    );
  }
  if (isEmpty) {
    return <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-6 text-center">{empty}</div>;
  }
  return <>{children}</>;
}
