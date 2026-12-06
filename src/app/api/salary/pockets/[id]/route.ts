import {
  badRequest,
  firstIssue,
  idFromParams,
  notFound,
  readJson,
  requireUserId,
  unauthorized,
} from "@/lib/api";
import { pocketPatch } from "@/lib/workspaces/salary";
import { deletePocket, updatePocket } from "@/lib/workspaces/salaryRepo";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const id = await idFromParams(params);
  if (!id) return badRequest("id ไม่ถูกต้อง");

  const parsed = pocketPatch.safeParse(await readJson(req));
  if (!parsed.success) return badRequest(firstIssue(parsed.error));

  try {
    const pocket = await updatePocket(userId, id, parsed.data);
    return pocket ? Response.json(pocket) : notFound();
  } catch (error) {
    console.error("[api/salary/pockets/:id] PATCH failed", error);
    return Response.json({ error: "แก้ไขกระเป๋าไม่สำเร็จ" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const id = await idFromParams(params);
  if (!id) return badRequest("id ไม่ถูกต้อง");

  try {
    return (await deletePocket(userId, id)) ? new Response(null, { status: 204 }) : notFound();
  } catch (error) {
    console.error("[api/salary/pockets/:id] DELETE failed", error);
    return Response.json({ error: "ลบกระเป๋าไม่สำเร็จ" }, { status: 500 });
  }
}
