import { describe, it, expect } from "vitest";
import {
  percentOf,
  pocketInput,
  salaryUpsert,
  summarizeSalary,
  toPocketIcon,
  type PocketView,
} from "./salary";

function makePocket(allocatedAmount: number, id = 1): PocketView {
  return {
    id,
    name: "กระเป๋า",
    icon: "wallet",
    color: "#6366f1",
    allocatedAmount,
    isWeeklyPool: false,
    sortOrder: 0,
  };
}

describe("summarizeSalary", () => {
  it("computes allocated and unallocated amounts", () => {
    expect(summarizeSalary(45000, [makePocket(20000), makePocket(5000, 2)])).toEqual({
      salary: 45000,
      allocated: 25000,
      unallocated: 20000,
      isOverAllocated: false,
    });
  });

  it("flags over-allocation", () => {
    expect(summarizeSalary(1000, [makePocket(1500)]).isOverAllocated).toBe(true);
  });
});

describe("percentOf", () => {
  it("rounds to one decimal and guards division by zero", () => {
    expect(percentOf(1, 3)).toBe(33.3);
    expect(percentOf(100, 0)).toBe(0);
  });
});

describe("toPocketIcon", () => {
  it("falls back to wallet for unknown or legacy emoji icons", () => {
    expect(toPocketIcon("piggy")).toBe("piggy");
    expect(toPocketIcon("📦")).toBe("wallet");
  });
});

describe("schemas", () => {
  it("validates salary input and defaults recordIncome to true", () => {
    const parsed = salaryUpsert.parse({ ym: "2026-12", amount: "45000", receivedAt: "2026-12-01" });
    expect(parsed.recordIncome).toBe(true);
    expect(salaryUpsert.safeParse({ ym: "2026-1", amount: 1, receivedAt: "2026-12-01" }).success).toBe(false);
  });

  it("rejects negative pocket amounts and unknown colors", () => {
    expect(pocketInput.safeParse({ ym: "2026-12", name: "a", allocatedAmount: -1 }).success).toBe(false);
    expect(pocketInput.safeParse({ ym: "2026-12", name: "a", allocatedAmount: 1, color: "red" }).success).toBe(false);
  });
});
