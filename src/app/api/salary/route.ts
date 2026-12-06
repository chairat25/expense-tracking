import { badRequest, firstIssue, notFound, readJson, requireUserId, unauthorized } from "@/lib/api";
import { thisMonthKey } from "@/lib/shared";
import { salaryUpsert, ymParam } from "@/lib/workspaces/salary";
import { deleteSalary, getSalaryMonth, upsertSalary } from "@/lib/workspaces/salaryRepo";

function ymFrom(req: Request) {
  return ymParam.safeParse(new URL(req.url).searchParams.get("ym") ?? thisMonthKey());
}

/** เงินเดือน + กระเป๋าของเดือน ym */
export async function GET(req: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const ym = ymFrom(req);
  if (!ym.success) return badRequest(firstIssue(ym.error));

  try {
    return Response.json(await getSalaryMonth(userId, ym.data));
  } catch (error) {
    console.error("[api/salary] GET failed", error);
    return Response.json({ error: "โหลดข้อมูลเงินเดือนไม่สำเร็จ" }, { status: 500 });
  }
}

/** บันทึก/แก้เงินเดือนของเดือน — sync รายรับในหน้ารายวันตาม recordIncome */
export async function PUT(req: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = salaryUpsert.safeParse(await readJson(req));
  if (!parsed.success) return badRequest(firstIssue(parsed.error));

  try {
    return Response.json(await upsertSalary(userId, parsed.data));
  } catch (error) {
    console.error("[api/salary] PUT failed", error);
    return Response.json({ error: "บันทึกเงินเดือนไม่สำเร็จ" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const ym = ymFrom(req);
  if (!ym.success) return badRequest(firstIssue(ym.error));

  try {
    const removed = await deleteSalary(userId, ym.data);
    return removed ? new Response(null, { status: 204 }) : notFound("ยังไม่มีเงินเดือนของเดือนนี้");
  } catch (error) {
    console.error("[api/salary] DELETE failed", error);
    return Response.json({ error: "ลบเงินเดือนไม่สำเร็จ" }, { status: 500 });
  }
}
