"use client";

import clsx from "clsx";
import type { ReactNode } from "react";

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-600 outline-none transition-colors focus:border-slate-500";

interface FieldProps {
  label: string;
  hint?: string;
  children: ReactNode;
}

export function Field({ label, hint, children }: FieldProps) {
  return (
    <label className="block space-y-1">
      <span className="block text-[11px] font-medium text-slate-400">{label}</span>
      {children}
      {hint && <span className="block text-[10px] text-slate-500">{hint}</span>}
    </label>
  );
}

interface TextInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: "text" | "date";
  autoFocus?: boolean;
  maxLength?: number;
}

export function TextInput({ value, onChange, placeholder, type = "text", autoFocus, maxLength }: TextInputProps) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      autoFocus={autoFocus}
      maxLength={maxLength}
      className={INPUT_CLASS}
    />
  );
}

interface NumberInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  isMoney?: boolean;
  min?: number;
  max?: number;
}

export function NumberInput({ value, onChange, placeholder, isMoney = true, min, max }: NumberInputProps) {
  return (
    <div className="relative">
      {isMoney && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">฿</span>}
      <input
        type="number"
        inputMode={isMoney ? "decimal" : "numeric"}
        step={isMoney ? "any" : 1}
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={clsx(INPUT_CLASS, isMoney && "pl-7")}
      />
    </div>
  );
}

interface ToggleProps {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Toggle({ label, hint, checked, onChange }: ToggleProps) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-emerald-500"
      />
      <span className="space-y-0.5">
        <span className="block text-xs font-medium text-slate-200">{label}</span>
        {hint && <span className="block text-[10px] text-slate-500">{hint}</span>}
      </span>
    </label>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
      {message}
    </p>
  );
}

/** แปลงข้อความในช่องตัวเลข — ว่าง = null */
export function parseNumber(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}
