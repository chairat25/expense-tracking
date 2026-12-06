import { badRequest, firstIssue, readJson, requireUserId, unauthorized } from "@/lib/api";
import { thisMonthKey, todayKey } from "@/lib/shared";
import { debtInput, sortDebts, summarizeDebts } from "@/lib/workspaces/debts";
import { createDebt, listDebts } from "@/lib/workspaces/debtsRepo";
import { ymParam } from "@/lib/workspaces/salary";

/** หนี้ทั้งหมด + สถานะจ่ายของเดือน ym (default = เดือนนี้) */
export async function GET(req: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const ymRaw = new URL(req.url).searchParams.get("ym") ?? thisMonthKey();
  const ym = ymParam.safeParse(ymRaw);
  if (!ym.success) return badRequest(firstIssue(ym.error));

  try {
    const debts = sortDebts(await listDebts(userId, ym.data));
    return Response.json({
      ym: ym.data,
      debts,
      summary: summarizeDebts(debts, ym.data, todayKey()),
    });
  } catch (error) {
    console.error("[api/debts] GET failed", error);
    return Response.json({ error: "โหลดรายการหนี้ไม่สำเร็จ" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = debtInput.safeParse(await readJson(req));
  if (!parsed.success) return badRequest(firstIssue(parsed.error));

  try {
    const row = await createDebt(userId, parsed.data);
    return Response.json({ id: row.id }, { status: 201 });
  } catch (error) {
    console.error("[api/debts] POST failed", error);
    return Response.json({ error: "บันทึกรายการหนี้ไม่สำเร็จ" }, { status: 500 });
  }
}
