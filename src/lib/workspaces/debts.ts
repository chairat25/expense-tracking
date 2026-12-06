import { z } from "zod";
import { daysInMonth } from "../shared";

export const DEBT_CATEGORIES = ["installment", "loan", "credit_card", "utility"] as const;
export type DebtCategory = (typeof DEBT_CATEGORIES)[number];

export const DEBT_CATEGORY_LABEL: Record<DebtCategory, string> = {
  installment: "ผ่อนสินค้า/รถ",
  loan: "สินเชื่อ/กู้ยืม",
  credit_card: "บัตรเครดิต",
  utility: "ค่าบริการรายเดือน",
};

const MAX_AMOUNT = 99_999_999;
const YM_REGEX = /^\d{4}-\d{2}$/;

export const debtInput = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อรายการ").max(100),
  lender: z.string().trim().max(100).default(""),
  category: z.enum(DEBT_CATEGORIES).default("installment"),
  monthlyAmount: z.coerce
    .number()
    .positive("ยอดต่อเดือนต้องมากกว่า 0")
    .max(MAX_AMOUNT),
  totalAmount: z.coerce.number().min(0).max(MAX_AMOUNT).nullable().default(null),
  dueDay: z.coerce.number().int().min(1, "วันครบกำหนด 1-31").max(31, "วันครบกำหนด 1-31"),
  recordExpense: z.boolean().default(true),
});

export const debtPatch = debtInput.partial();

export const debtPaymentInput = z.object({
  ym: z.string().regex(YM_REGEX, "เดือนต้องเป็น YYYY-MM"),
});

export type DebtInput = z.infer<typeof debtInput>;

export type DebtPaymentView = {
  amount: number;
  paidAt: string;
  txId: number | null;
};

export type DebtView = {
  id: number;
  name: string;
  lender: string;
  category: DebtCategory;
  monthlyAmount: number;
  totalAmount: number | null;
  dueDay: number;
  recordExpense: boolean;
  payment: DebtPaymentView | null;
  paidTotal: number;
  remaining: number | null;
};

export type DebtStatus = "paid" | "overdue" | "due_soon" | "upcoming";

export type DebtsSummary = {
  total: number;
  paid: number;
  pending: number;
  count: number;
  overdueCount: number;
};

const DUE_SOON_DAYS = 3;

/** วันครบกำหนดจริงในเดือน ym — dueDay 31 ในเดือนที่มี 30 วันจะเลื่อนเป็นวันสุดท้ายของเดือน */
export function dueDateOf(dueDay: number, ym: string): string {
  const day = Math.min(dueDay, daysInMonth(ym));
  return `${ym}-${String(day).padStart(2, "0")}`;
}

export function debtStatus(
  debt: Pick<DebtView, "dueDay" | "payment">,
  ym: string,
  today: string,
): DebtStatus {
  if (debt.payment) return "paid";
  const due = dueDateOf(debt.dueDay, ym);
  if (today > due) return "overdue";
  const daysLeft = (Date.parse(due) - Date.parse(today)) / 86_400_000;
  return daysLeft <= DUE_SOON_DAYS ? "due_soon" : "upcoming";
}

export function summarizeDebts(
  debts: DebtView[],
  ym: string,
  today: string,
): DebtsSummary {
  const total = debts.reduce((sum, d) => sum + d.monthlyAmount, 0);
  const paid = debts.reduce((sum, d) => sum + (d.payment?.amount ?? 0), 0);
  const overdueCount = debts.filter(
    (d) => debtStatus(d, ym, today) === "overdue",
  ).length;
  return {
    total,
    paid,
    pending: Math.max(0, total - paid),
    count: debts.length,
    overdueCount,
  };
}

/** ยอดหนี้คงเหลือ ไม่ติดลบ — null ถ้าหนี้รายการนั้นไม่มียอดก้อน */
export function remainingOf(totalAmount: number | null, paidTotal: number): number | null {
  if (totalAmount === null) return null;
  return Math.max(0, totalAmount - paidTotal);
}

/** วันที่ลงรายการจ่าย: เดือนปัจจุบันใช้วันนี้ เดือนอื่นใช้วันครบกำหนดของเดือนนั้น */
export function paymentDateFor(dueDay: number, ym: string, today: string): string {
  return today.startsWith(`${ym}-`) ? today : dueDateOf(dueDay, ym);
}

export function sortDebts(debts: DebtView[]): DebtView[] {
  return [...debts].sort((a, b) => {
    const paidOrder = Number(Boolean(a.payment)) - Number(Boolean(b.payment));
    return paidOrder !== 0 ? paidOrder : a.dueDay - b.dueDay;
  });
}
