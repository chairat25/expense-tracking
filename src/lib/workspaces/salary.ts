import { z } from "zod";

const MAX_AMOUNT = 99_999_999;
const YM_REGEX = /^\d{4}-\d{2}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const ymParam = z.string().regex(YM_REGEX, "เดือนต้องเป็น YYYY-MM");

export const POCKET_ICONS = ["wallet", "home", "calendar", "piggy", "car", "heart", "gift", "shield"] as const;
export type PocketIcon = (typeof POCKET_ICONS)[number];

export const POCKET_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#f43f5e", "#0ea5e9", "#a855f7"] as const;

export const salaryUpsert = z.object({
  ym: ymParam,
  amount: z.coerce.number().positive("จำนวนเงินต้องมากกว่า 0").max(MAX_AMOUNT),
  receivedAt: z.string().regex(DATE_REGEX, "วันที่ต้องเป็น YYYY-MM-DD"),
  note: z.string().trim().max(300).default(""),
  recordIncome: z.boolean().default(true),
});

export const pocketInput = z.object({
  ym: ymParam,
  name: z.string().trim().min(1, "กรุณากรอกชื่อกระเป๋า").max(80),
  allocatedAmount: z.coerce.number().min(0, "จำนวนเงินต้องไม่ติดลบ").max(MAX_AMOUNT),
  icon: z.enum(POCKET_ICONS).default("wallet"),
  color: z.enum(POCKET_COLORS).default("#6366f1"),
  isWeeklyPool: z.boolean().default(false),
});

export const pocketPatch = pocketInput.omit({ ym: true }).partial();

export const pocketCopyInput = z.object({ fromYm: ymParam, toYm: ymParam });

export type SalaryUpsert = z.infer<typeof salaryUpsert>;

export type SalaryView = {
  id: number;
  ym: string;
  amount: number;
  receivedAt: string;
  note: string;
  incomeTxId: number | null;
};

export type PocketView = {
  id: number;
  name: string;
  icon: PocketIcon;
  color: string;
  allocatedAmount: number;
  isWeeklyPool: boolean;
  sortOrder: number;
};

export type SalarySummary = {
  salary: number;
  allocated: number;
  unallocated: number;
  isOverAllocated: boolean;
};

export function summarizeSalary(salary: number, pockets: PocketView[]): SalarySummary {
  const allocated = pockets.reduce((sum, p) => sum + p.allocatedAmount, 0);
  const unallocated = salary - allocated;
  return { salary, allocated, unallocated, isOverAllocated: unallocated < 0 };
}

/** สัดส่วนเป็น % ปัดทศนิยม 1 ตำแหน่ง — เงินเดือน 0 คืน 0 กันหารศูนย์ */
export function percentOf(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

export function toPocketIcon(value: string): PocketIcon {
  return (POCKET_ICONS as readonly string[]).includes(value) ? (value as PocketIcon) : "wallet";
}
