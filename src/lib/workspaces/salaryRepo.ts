import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { salaries, salaryPockets, transactions, userSettings } from "@/db/schema";
import type { z } from "zod";
import {
  toPocketIcon,
  type pocketInput,
  type pocketPatch,
  type PocketView,
  type SalaryUpsert,
  type SalaryView,
} from "./salary";

const INCOME_CATEGORY = "other";
const APPLY_MODE_INCOME = "income_tx";
const APPLY_MODE_NONE = "opening_balance";

type DbOrTx = Pick<typeof db, "insert" | "update" | "delete" | "select">;
type PocketRow = typeof salaryPockets.$inferSelect;
type SalaryRow = typeof salaries.$inferSelect;

function toPocketView(row: PocketRow): PocketView {
  return {
    id: row.id,
    name: row.name,
    icon: toPocketIcon(row.icon),
    color: row.color,
    allocatedAmount: Number(row.allocatedAmount),
    isWeeklyPool: row.isWeeklyPool,
    sortOrder: row.sortOrder,
  };
}

function toSalaryView(row: SalaryRow): SalaryView {
  return {
    id: row.id,
    ym: row.ym,
    amount: Number(row.amount),
    receivedAt: row.receivedAt,
    note: row.note,
    incomeTxId: row.incomeTxId,
  };
}

export async function listPockets(userId: string, ym: string): Promise<PocketView[]> {
  const rows = await db
    .select()
    .from(salaryPockets)
    .where(and(eq(salaryPockets.userId, userId), eq(salaryPockets.ym, ym)))
    .orderBy(asc(salaryPockets.sortOrder), asc(salaryPockets.id));
  return rows.map(toPocketView);
}

export async function getSalaryMonth(userId: string, ym: string) {
  const [[salary], pockets, [settings]] = await Promise.all([
    db
      .select()
      .from(salaries)
      .where(and(eq(salaries.userId, userId), eq(salaries.ym, ym))),
    listPockets(userId, ym),
    db
      .select({ defaultSalary: userSettings.defaultSalary })
      .from(userSettings)
      .where(eq(userSettings.userId, userId)),
  ]);
  return {
    ym,
    salary: salary ? toSalaryView(salary) : null,
    defaultSalary: Number(settings?.defaultSalary ?? 0),
    pockets,
  };
}

function incomeNote(ym: string, note: string): string {
  return (note || `เงินเดือน ${ym}`).slice(0, 300);
}

/**
 * sync รายรับในหน้ารายวันให้ตรงกับเงินเดือน
 * - ต้องการลง + มี tx เดิม → อัปเดต (ถ้า tx ถูกลบไปแล้วจากหน้ารายวันจะสร้างใหม่)
 * - ไม่ต้องการลง → ลบ tx เดิมทิ้ง
 */
async function syncIncomeTx(
  tx: DbOrTx,
  userId: string,
  input: SalaryUpsert,
  existingTxId: number | null,
): Promise<number | null> {
  if (!input.recordIncome) {
    if (existingTxId !== null) {
      await tx
        .delete(transactions)
        .where(and(eq(transactions.id, existingTxId), eq(transactions.userId, userId)));
    }
    return null;
  }

  const values = {
    date: input.receivedAt,
    amount: input.amount.toFixed(2),
    note: incomeNote(input.ym, input.note),
  };

  if (existingTxId !== null) {
    const [updated] = await tx
      .update(transactions)
      .set(values)
      .where(and(eq(transactions.id, existingTxId), eq(transactions.userId, userId)))
      .returning({ id: transactions.id });
    if (updated) return updated.id;
  }

  const [created] = await tx
    .insert(transactions)
    .values({ userId, type: "income", category: INCOME_CATEGORY, spentAt: new Date(), ...values })
    .returning({ id: transactions.id });
  return created.id;
}

export async function upsertSalary(userId: string, input: SalaryUpsert): Promise<SalaryView> {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(salaries)
      .where(and(eq(salaries.userId, userId), eq(salaries.ym, input.ym)));

    const incomeTxId = await syncIncomeTx(tx, userId, input, existing?.incomeTxId ?? null);
    const values = {
      amount: input.amount.toFixed(2),
      receivedAt: input.receivedAt,
      note: input.note,
      applyMode: input.recordIncome ? APPLY_MODE_INCOME : APPLY_MODE_NONE,
      incomeTxId,
    };

    const [row] = await tx
      .insert(salaries)
      .values({ userId, ym: input.ym, ...values })
      .onConflictDoUpdate({ target: [salaries.userId, salaries.ym], set: values })
      .returning();

    // จำไว้เป็นค่าเริ่มต้นของเดือนถัดไป
    await tx
      .insert(userSettings)
      .values({ userId, defaultSalary: values.amount })
      .onConflictDoUpdate({ target: userSettings.userId, set: { defaultSalary: values.amount } });

    return toSalaryView(row);
  });
}

export async function deleteSalary(userId: string, ym: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [removed] = await tx
      .delete(salaries)
      .where(and(eq(salaries.userId, userId), eq(salaries.ym, ym)))
      .returning({ incomeTxId: salaries.incomeTxId });
    if (!removed) return false;
    if (removed.incomeTxId !== null) {
      await tx
        .delete(transactions)
        .where(and(eq(transactions.id, removed.incomeTxId), eq(transactions.userId, userId)));
    }
    return true;
  });
}

type PocketInput = z.infer<typeof pocketInput>;
type PocketPatch = z.infer<typeof pocketPatch>;

export async function createPocket(userId: string, input: PocketInput): Promise<PocketView> {
  const existing = await listPockets(userId, input.ym);
  const [row] = await db
    .insert(salaryPockets)
    .values({
      userId,
      ym: input.ym,
      name: input.name,
      icon: input.icon,
      color: input.color,
      allocatedAmount: input.allocatedAmount.toFixed(2),
      isWeeklyPool: input.isWeeklyPool,
      sortOrder: existing.length,
    })
    .returning();
  return toPocketView(row);
}

export async function updatePocket(
  userId: string,
  id: number,
  patch: PocketPatch,
): Promise<PocketView | null> {
  const { allocatedAmount, ...rest } = patch;
  const [row] = await db
    .update(salaryPockets)
    .set({
      ...rest,
      ...(allocatedAmount !== undefined && { allocatedAmount: allocatedAmount.toFixed(2) }),
    })
    .where(and(eq(salaryPockets.id, id), eq(salaryPockets.userId, userId)))
    .returning();
  return row ? toPocketView(row) : null;
}

export async function deletePocket(userId: string, id: number): Promise<boolean> {
  const [row] = await db
    .delete(salaryPockets)
    .where(and(eq(salaryPockets.id, id), eq(salaryPockets.userId, userId)))
    .returning({ id: salaryPockets.id });
  return Boolean(row);
}

/** คัดลอกแผนกระเป๋าจากเดือนก่อน — ทำได้เฉพาะเดือนปลายทางที่ยังว่าง กันซ้ำ */
export async function copyPockets(
  userId: string,
  fromYm: string,
  toYm: string,
): Promise<"empty_source" | "target_not_empty" | PocketView[]> {
  const [source, target] = await Promise.all([
    listPockets(userId, fromYm),
    listPockets(userId, toYm),
  ]);
  if (source.length === 0) return "empty_source";
  if (target.length > 0) return "target_not_empty";

  const rows = await db
    .insert(salaryPockets)
    .values(
      source.map((p) => ({
        userId,
        ym: toYm,
        name: p.name,
        icon: p.icon,
        color: p.color,
        allocatedAmount: p.allocatedAmount.toFixed(2),
        isWeeklyPool: p.isWeeklyPool,
        sortOrder: p.sortOrder,
      })),
    )
    .returning();
  return rows.map(toPocketView);
}
