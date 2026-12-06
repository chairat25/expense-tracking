import {
  badRequest,
  firstIssue,
  idFromParams,
  notFound,
  readJson,
  requireUserId,
  unauthorized,
} from "@/lib/api";
import { debtPaymentInput } from "@/lib/workspaces/debts";
import { markDebtPaid, unmarkDebtPaid } from "@/lib/workspaces/debtsRepo";

type Ctx = { params: Promise<{ id: string }> };

/** จ่ายงวดเดือน ym — ถ้าหนี้ตั้ง recordExpense ไว้จะลงรายจ่ายหมวดบิลในหน้ารายวันให้ด้วย */
export async function PUT(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const id = await idFromParams(params);
  if (!id) return badRequest("id ไม่ถูกต้อง");

  const parsed = debtPaymentInput.safeParse(await readJson(req));
  if (!parsed.success) return badRequest(firstIssue(parsed.error));

  try {
    const result = await markDebtPaid(userId, id, parsed.data.ym);
    return result === "ok" ? Response.json({ ok: true }) : notFound();
  } catch (error) {
    console.error("[api/debts/:id/payment] PUT failed", error);
    return Response.json({ error: "บันทึกการจ่ายไม่สำเร็จ" }, { status: 500 });
  }
}

/** ยกเลิกการจ่าย (?ym=YYYY-MM) และลบรายจ่ายที่ระบบลงไว้ */
export async function DELETE(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const id = await idFromParams(params);
  if (!id) return badRequest("id ไม่ถูกต้อง");

  const parsed = debtPaymentInput.safeParse({
    ym: new URL(req.url).searchParams.get("ym"),
  });
  if (!parsed.success) return badRequest(firstIssue(parsed.error));

  try {
    const removed = await unmarkDebtPaid(userId, id, parsed.data.ym);
    return removed ? new Response(null, { status: 204 }) : notFound("ยังไม่ได้จ่ายงวดนี้");
  } catch (error) {
    console.error("[api/debts/:id/payment] DELETE failed", error);
    return Response.json({ error: "ยกเลิกการจ่ายไม่สำเร็จ" }, { status: 500 });
  }
}
