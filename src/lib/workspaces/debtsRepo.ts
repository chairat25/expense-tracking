import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { debtPayments, debts, transactions, type Debt } from "@/db/schema";
import { todayKey } from "../shared";
import {
  DEBT_CATEGORIES,
  paymentDateFor,
  remainingOf,
  type DebtCategory,
  type DebtInput,
  type DebtView,
} from "./debts";

const EXPENSE_CATEGORY = "bill";

function toCategory(value: string): DebtCategory {
  return (DEBT_CATEGORIES as readonly string[]).includes(value)
    ? (value as DebtCategory)
    : "installment";
}

function toMoney(value: number | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  return value === null ? null : value.toFixed(2);
}

export async function listDebts(userId: string, ym: string): Promise<DebtView[]> {
  const [debtRows, paymentRows] = await Promise.all([
    db
      .select()
      .from(debts)
      .where(and(eq(debts.userId, userId), eq(debts.isActive, true)))
      .orderBy(asc(debts.dueDay), asc(debts.id)),
    db.select().from(debtPayments).where(eq(debtPayments.userId, userId)),
  ]);

  return debtRows.map((row) => {
    const own = paymentRows.filter((p) => p.debtId === row.id);
    const paidTotal = own.reduce((sum, p) => sum + Number(p.amount), 0);
    const current = own.find((p) => p.ym === ym);
    const totalAmount = row.totalAmount === null ? null : Number(row.totalAmount);
    return {
      id: row.id,
      name: row.name,
      lender: row.lender,
      category: toCategory(row.category),
      monthlyAmount: Number(row.monthlyAmount),
      totalAmount,
      dueDay: row.dueDay,
      recordExpense: row.recordExpense,
      payment: current
        ? { amount: Number(current.amount), paidAt: current.paidAt, txId: current.txId }
        : null,
      paidTotal,
      remaining: remainingOf(totalAmount, paidTotal),
    };
  });
}

export async function createDebt(userId: string, input: DebtInput): Promise<Debt> {
  const [row] = await db
    .insert(debts)
    .values({
      userId,
      name: input.name,
      lender: input.lender,
      category: input.category,
      monthlyAmount: input.monthlyAmount.toFixed(2),
      totalAmount: toMoney(input.totalAmount),
      dueDay: input.dueDay,
      recordExpense: input.recordExpense,
    })
    .returning();
  return row;
}

export async function updateDebt(
  userId: string,
  id: number,
  patch: Partial<DebtInput>,
): Promise<Debt | null> {
  const { monthlyAmount, totalAmount, ...rest } = patch;
  const [row] = await db
    .update(debts)
    .set({
      ...rest,
      ...(monthlyAmount !== undefined && { monthlyAmount: monthlyAmount.toFixed(2) }),
      ...(totalAmount !== undefined && { totalAmount: toMoney(totalAmount) }),
    })
    .where(and(eq(debts.id, id), eq(debts.userId, userId)))
    .returning();
  return row ?? null;
}

/** ลบหนี้ + ประวัติจ่าย แต่เก็บรายจ่ายในหน้ารายวันไว้ เพราะเป็นเงินที่จ่ายไปจริง */
export async function deleteDebt(userId: string, id: number): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx
      .delete(debtPayments)
      .where(and(eq(debtPayments.debtId, id), eq(debtPayments.userId, userId)));
    const [row] = await tx
      .delete(debts)
      .where(and(eq(debts.id, id), eq(debts.userId, userId)))
      .returning({ id: debts.id });
    return Boolean(row);
  });
}

async function findDebt(userId: string, id: number) {
  const [row] = await db
    .select()
    .from(debts)
    .where(and(eq(debts.id, id), eq(debts.userId, userId)));
  return row ?? null;
}

async function findPayment(userId: string, debtId: number, ym: string) {
  const [row] = await db
    .select()
    .from(debtPayments)
    .where(
      and(
        eq(debtPayments.debtId, debtId),
        eq(debtPayments.userId, userId),
        eq(debtPayments.ym, ym),
      ),
    );
  return row ?? null;
}

/** จ่ายงวดเดือน ym — กดซ้ำได้ (idempotent) ถ้าจ่ายแล้วคืนของเดิม */
export async function markDebtPaid(
  userId: string,
  debtId: number,
  ym: string,
): Promise<"not_found" | "ok"> {
  const debt = await findDebt(userId, debtId);
  if (!debt) return "not_found";
  if (await findPayment(userId, debtId, ym)) return "ok";

  const paidAt = paymentDateFor(debt.dueDay, ym, todayKey());
  await db.transaction(async (tx) => {
    let txId: number | null = null;
    if (debt.recordExpense) {
      const [expense] = await tx
        .insert(transactions)
        .values({
          userId,
          date: paidAt,
          spentAt: new Date(),
          type: "expense",
          amount: debt.monthlyAmount,
          category: EXPENSE_CATEGORY,
          note: `ค่างวด: ${debt.name}`.slice(0, 300),
        })
        .returning({ id: transactions.id });
      txId = expense.id;
    }
    await tx
      .insert(debtPayments)
      .values({ userId, debtId, ym, amount: debt.monthlyAmount, paidAt, txId })
      .onConflictDoNothing();
  });
  return "ok";
}

/** ยกเลิกการจ่าย + ลบรายจ่ายที่ระบบลงให้ (ถ้ามี) */
export async function unmarkDebtPaid(
  userId: string,
  debtId: number,
  ym: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [removed] = await tx
      .delete(debtPayments)
      .where(
        and(
          eq(debtPayments.debtId, debtId),
          eq(debtPayments.userId, userId),
          eq(debtPayments.ym, ym),
        ),
      )
      .returning({ txId: debtPayments.txId });
    if (!removed) return false;
    if (removed.txId !== null) {
      await tx
        .delete(transactions)
        .where(and(eq(transactions.id, removed.txId), eq(transactions.userId, userId)));
    }
    return true;
  });
}
