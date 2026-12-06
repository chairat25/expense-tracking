import type { DebtInput, DebtsSummary, DebtView } from "./debts";
import type { PocketView, SalaryUpsert, SalaryView } from "./salary";

const JSON_HEADERS = { "Content-Type": "application/json" };
const NO_CONTENT = 204;

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: unknown };
    if (typeof body.error === "string") return body.error;
  } catch {
    // body ไม่ใช่ JSON — ใช้ข้อความกลางด้านล่าง
  }
  return res.status === 401 ? "กรุณาเข้าสู่ระบบใหม่" : "เกิดข้อผิดพลาด ลองใหม่อีกครั้ง";
}

export async function apiRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new ApiError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ต", 0);
  }
  if (!res.ok) throw new ApiError(await errorMessage(res), res.status);
  return (res.status === NO_CONTENT ? undefined : await res.json()) as T;
}

function send<T>(url: string, method: string, body?: unknown): Promise<T> {
  return apiRequest<T>(url, {
    method,
    headers: JSON_HEADERS,
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

export type DebtsResponse = { ym: string; debts: DebtView[]; summary: DebtsSummary };

export const debtsApi = {
  list: (ym: string) => apiRequest<DebtsResponse>(`/api/debts?ym=${ym}`),
  create: (input: DebtInput) => send<{ id: number }>("/api/debts", "POST", input),
  update: (id: number, input: Partial<DebtInput>) =>
    send<{ id: number }>(`/api/debts/${id}`, "PATCH", input),
  remove: (id: number) => send<void>(`/api/debts/${id}`, "DELETE"),
  markPaid: (id: number, ym: string) =>
    send<{ ok: true }>(`/api/debts/${id}/payment`, "PUT", { ym }),
  unmarkPaid: (id: number, ym: string) =>
    send<void>(`/api/debts/${id}/payment?ym=${ym}`, "DELETE"),
};

export type SalaryMonthResponse = {
  ym: string;
  salary: SalaryView | null;
  defaultSalary: number;
  pockets: PocketView[];
};

export type PocketDraft = Omit<PocketView, "id" | "sortOrder">;

export const salaryApi = {
  get: (ym: string) => apiRequest<SalaryMonthResponse>(`/api/salary?ym=${ym}`),
  save: (input: SalaryUpsert) => send<SalaryView>("/api/salary", "PUT", input),
  remove: (ym: string) => send<void>(`/api/salary?ym=${ym}`, "DELETE"),
  createPocket: (ym: string, draft: PocketDraft) =>
    send<PocketView>("/api/salary/pockets", "POST", { ym, ...draft }),
  updatePocket: (id: number, draft: Partial<PocketDraft>) =>
    send<PocketView>(`/api/salary/pockets/${id}`, "PATCH", draft),
  removePocket: (id: number) => send<void>(`/api/salary/pockets/${id}`, "DELETE"),
  copyPockets: (fromYm: string, toYm: string) =>
    send<{ pockets: PocketView[] }>("/api/salary/pockets/copy", "POST", { fromYm, toYm }),
};

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "เกิดข้อผิดพลาด ลองใหม่อีกครั้ง";
}
