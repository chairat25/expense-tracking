import { describe, it, expect } from "vitest";
import {
  debtInput,
  debtStatus,
  dueDateOf,
  paymentDateFor,
  remainingOf,
  sortDebts,
  summarizeDebts,
  type DebtView,
} from "./debts";

function makeDebt(overrides: Partial<DebtView> = {}): DebtView {
  return {
    id: 1,
    name: "ผ่อนรถ",
    lender: "ธนาคาร",
    category: "installment",
    monthlyAmount: 1000,
    totalAmount: null,
    dueDay: 10,
    recordExpense: true,
    payment: null,
    paidTotal: 0,
    remaining: null,
    ...overrides,
  };
}

describe("dueDateOf", () => {
  it("clamps due day to the last day of short months", () => {
    expect(dueDateOf(31, "2026-02")).toBe("2026-02-28");
    expect(dueDateOf(5, "2026-12")).toBe("2026-12-05");
  });
});

describe("debtStatus", () => {
  it("returns paid when a payment exists regardless of date", () => {
    const debt = makeDebt({ payment: { amount: 1000, paidAt: "2026-12-01", txId: null } });
    expect(debtStatus(debt, "2026-12", "2026-12-25")).toBe("paid");
  });

  it("returns overdue after the due date", () => {
    expect(debtStatus(makeDebt({ dueDay: 5 }), "2026-12", "2026-12-06")).toBe("overdue");
  });

  it("returns due_soon within 3 days and upcoming otherwise", () => {
    expect(debtStatus(makeDebt({ dueDay: 8 }), "2026-12", "2026-12-06")).toBe("due_soon");
    expect(debtStatus(makeDebt({ dueDay: 20 }), "2026-12", "2026-12-06")).toBe("upcoming");
  });
});

describe("summarizeDebts", () => {
  it("sums total, paid and pending amounts", () => {
    const debts = [
      makeDebt({ id: 1, monthlyAmount: 1000, payment: { amount: 1000, paidAt: "2026-12-01", txId: 9 } }),
      makeDebt({ id: 2, monthlyAmount: 500, dueDay: 1 }),
    ];
    expect(summarizeDebts(debts, "2026-12", "2026-12-06")).toEqual({
      total: 1500,
      paid: 1000,
      pending: 500,
      count: 2,
      overdueCount: 1,
    });
  });

  it("returns zeros for an empty list", () => {
    expect(summarizeDebts([], "2026-12", "2026-12-06")).toEqual({
      total: 0,
      paid: 0,
      pending: 0,
      count: 0,
      overdueCount: 0,
    });
  });
});

describe("remainingOf", () => {
  it("returns null when no total amount and never goes negative", () => {
    expect(remainingOf(null, 500)).toBeNull();
    expect(remainingOf(1000, 400)).toBe(600);
    expect(remainingOf(1000, 1500)).toBe(0);
  });
});

describe("paymentDateFor", () => {
  it("uses today for the current month and the due date for other months", () => {
    expect(paymentDateFor(25, "2026-12", "2026-12-06")).toBe("2026-12-06");
    expect(paymentDateFor(25, "2026-11", "2026-12-06")).toBe("2026-11-25");
  });
});

describe("sortDebts", () => {
  it("puts unpaid first, then sorts by due day without mutating input", () => {
    const input = [
      makeDebt({ id: 1, dueDay: 3, payment: { amount: 1, paidAt: "2026-12-01", txId: null } }),
      makeDebt({ id: 2, dueDay: 20 }),
      makeDebt({ id: 3, dueDay: 10 }),
    ];
    expect(sortDebts(input).map((d) => d.id)).toEqual([3, 2, 1]);
    expect(input.map((d) => d.id)).toEqual([1, 2, 3]);
  });
});

describe("debtInput", () => {
  it("rejects empty name and out-of-range due day", () => {
    expect(debtInput.safeParse({ name: " ", monthlyAmount: 100, dueDay: 5 }).success).toBe(false);
    expect(debtInput.safeParse({ name: "a", monthlyAmount: 100, dueDay: 32 }).success).toBe(false);
  });

  it("applies defaults for optional fields", () => {
    const parsed = debtInput.parse({ name: "บัตร", monthlyAmount: "250", dueDay: "28" });
    expect(parsed).toMatchObject({
      lender: "",
      category: "installment",
      monthlyAmount: 250,
      totalAmount: null,
      dueDay: 28,
      recordExpense: true,
    });
  });
});
