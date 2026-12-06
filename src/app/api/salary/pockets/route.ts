import { badRequest, firstIssue, readJson, requireUserId, unauthorized } from "@/lib/api";
import { pocketInput } from "@/lib/workspaces/salary";
import { createPocket } from "@/lib/workspaces/salaryRepo";

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = pocketInput.safeParse(await readJson(req));
  if (!parsed.success) return badRequest(firstIssue(parsed.error));

  try {
    return Response.json(await createPocket(userId, parsed.data), { status: 201 });
  } catch (error) {
    console.error("[api/salary/pockets] POST failed", error);
    return Response.json({ error: "สร้างกระเป๋าไม่สำเร็จ" }, { status: 500 });
  }
}
