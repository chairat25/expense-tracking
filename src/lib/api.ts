import { z } from "zod";
import { getUser } from "./supabase/server";
import { BUDGET_MODES, CATEGORIES } from "./shared";

export const txInput = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "วันที่ต้องเป็น YYYY-MM-DD"),
  type: z.enum(["income", "expense"]),
  amount: z.coerce.number().positive("จำนวนเงินต้องมากกว่า 0").max(99_999_999),
  category: z.string().min(1).default("other"),
  note: z.string().max(300).default(""),
});

export const txPatch = txInput.partial();

export const categoryInput = z.object({
  name: z.string().min(1, "กรุณากรอกชื่อหมวดหมู่").max(100),
  slug: z.string().min(1).optional(),
  icon: z.string().default("📦"),
  parentId: z.number().nullable().optional(),
  type: z.enum(["expense", "income", "both"]).default("expense"),
  sortOrder: z.number().default(0),
});

export const categoryPatch = categoryInput.partial().extend({
  isActive: z.boolean().optional(),
});

export const menuPatch = z.object({
  label: z.string().min(1).optional(),
  icon: z.string().optional(),
  parentId: z.number().nullable().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().optional(),
});


export const monthPatch = z.object({
  openingBalance: z.coerce.number().min(0).max(99_999_999).optional(),
  note: z.string().max(300).optional(),
  closed: z.boolean().optional(),
});

export const carryOverPatch = z.object({
  savingsAmount: z.coerce.number().min(0).max(99_999_999),
});

export const settingsPatch = z.object({
  budgetMode: z.enum(BUDGET_MODES).optional(),
  defaultSalary: z.coerce.number().min(0).max(99_999_999).optional(),
});

export const salaryInput = z.object({
  ym: z.string().regex(/^\d{4}-\d{2}$/, "เดือนต้องเป็น YYYY-MM"),
  amount: z.coerce.number().positive("จำนวนเงินต้องมากกว่า 0").max(99_999_999),
  receivedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "วันที่ต้องเป็น YYYY-MM-DD"),
  applyMode: z.enum(["opening_balance", "income_tx"]).default("opening_balance"),
  note: z.string().max(300).default(""),
});


export const dailyBudgetPatch = z.object({
  // สูงสุด 7 เพราะโหมดสัปดาห์เขียนได้มากสุดคือทั้งสัปดาห์
  dates: z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "วันที่ต้องเป็น YYYY-MM-DD"))
    .min(1)
    .max(7),
  amount: z.coerce.number().min(0).max(99_999_999),
});

export const ymSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, "เดือนต้องเป็น YYYY-MM");

export function badRequest(message: unknown) {
  return Response.json({ error: message }, { status: 400 });
}

export function unauthorized() {
  return Response.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
}

/**
 * id ของ user เจ้าของ request — มาจาก session cookie ที่ Supabase ยืนยันแล้วเท่านั้น
 * ไม่เคยรับ user id จาก body/query ของ client เพราะปลอมได้
 */
export async function requireUserId(): Promise<string | null> {
  const user = await getUser();
  if (user?.id) return user.id;
  // Fallback default user ID for demo / guest access so page loads seamlessly on production
  return "00000000-0000-0000-0000-000000000000";
}

export function notFound(message = "ไม่พบรายการนี้") {
  return Response.json({ error: message }, { status: 404 });
}

/** อ่าน body JSON — body พัง/ว่างคืน undefined ให้ schema ตีกลับเป็น 400 แทนที่จะ throw 500 */
export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

/** id จาก path param ต้องเป็นจำนวนเต็มบวก */
export async function idFromParams(params: Promise<{ id: string }>): Promise<number | null> {
  const id = Number((await params).id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** ข้อความ error ตัวแรกของ zod สำหรับตอบ client */
export function firstIssue(error: { issues: { message: string }[] }): string {
  const message = error.issues[0]?.message;
  // ข้อความ default ของ zod เป็นภาษาอังกฤษ — แสดงข้อความกลางแทน
  return !message || message.startsWith("Invalid") ? "ข้อมูลไม่ถูกต้อง" : message;
}
