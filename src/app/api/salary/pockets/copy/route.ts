import { badRequest, firstIssue, readJson, requireUserId, unauthorized } from "@/lib/api";
import { pocketCopyInput } from "@/lib/workspaces/salary";
import { copyPockets } from "@/lib/workspaces/salaryRepo";

/** คัดลอกแผนกระเป๋าจาก fromYm ไป toYm (เดือนปลายทางต้องยังไม่มีกระเป๋า) */
export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = pocketCopyInput.safeParse(await readJson(req));
  if (!parsed.success) return badRequest(firstIssue(parsed.error));

  try {
    const result = await copyPockets(userId, parsed.data.fromYm, parsed.data.toYm);
    if (result === "empty_source") return badRequest("เดือนก่อนยังไม่มีกระเป๋าให้คัดลอก");
    if (result === "target_not_empty") return badRequest("เดือนนี้มีกระเป๋าอยู่แล้ว");
    return Response.json({ pockets: result }, { status: 201 });
  } catch (error) {
    console.error("[api/salary/pockets/copy] POST failed", error);
    return Response.json({ error: "คัดลอกกระเป๋าไม่สำเร็จ" }, { status: 500 });
  }
}
