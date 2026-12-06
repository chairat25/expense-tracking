"use client";

import { useEffect, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { useBodyScrollLock } from "../../lib/useBodyScrollLock";

interface WorkspaceSheetProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
  footer: ReactNode;
}

/** popover กลางจอสำหรับฟอร์มของ workspace — Esc/แตะพื้นหลังเพื่อปิด */
export default function WorkspaceSheet({
  title,
  isOpen,
  onClose,
  onSubmit,
  children,
  footer,
}: WorkspaceSheetProps) {
  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="ปิด" onClick={onClose} className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" />
      <form
        onSubmit={handleSubmit}
        className="relative flex max-h-[88dvh] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <h2 className="text-sm font-bold text-white">{title}</h2>
          <button type="button" aria-label="ปิด" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-3 overflow-y-auto px-4 py-4">{children}</div>
        <div className="flex items-center gap-2 border-t border-slate-800 px-4 py-3">{footer}</div>
      </form>
    </div>
  );
}
