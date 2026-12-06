import {
  badRequest,
  firstIssue,
  idFromParams,
  notFound,
  readJson,
  requireUserId,
  unauthorized,
} from "@/lib/api";
import { debtPatch } from "@/lib/workspaces/debts";
import { deleteDebt, updateDebt } from "@/lib/workspaces/debtsRepo";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const id = await idFromParams(params);
  if (!id) return badRequest("id ไม่ถูกต้อง");

  const parsed = debtPatch.safeParse(await readJson(req));
  if (!parsed.success) return badRequest(firstIssue(parsed.error));

  try {
    const row = await updateDebt(userId, id, parsed.data);
    return row ? Response.json({ id: row.id }) : notFound();
  } catch (error) {
    console.error("[api/debts/:id] PATCH failed", error);
    return Response.json({ error: "แก้ไขรายการหนี้ไม่สำเร็จ" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const id = await idFromParams(params);
  if (!id) return badRequest("id ไม่ถูกต้อง");

  try {
    return (await deleteDebt(userId, id)) ? new Response(null, { status: 204 }) : notFound();
  } catch (error) {
    console.error("[api/debts/:id] DELETE failed", error);
    return Response.json({ error: "ลบรายการหนี้ไม่สำเร็จ" }, { status: 500 });
  }
}
