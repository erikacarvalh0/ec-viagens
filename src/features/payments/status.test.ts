import { describe, expect, it } from "vitest";

import { chargeProgress } from "./status";

const noon = (date: string) => new Date(`${date}T12:00:00Z`);
// 21:30 in São Paulo on Nov 30, already Dec 1 in UTC.
const now = new Date("2026-12-01T00:30:00Z");

describe("charge progress", () => {
  it("shows a link nobody bought by the due date as overdue, using the Brazilian date", () => {
    const charge = { status: "PENDING" as const, amountCents: 60000, installments: [] };

    expect(chargeProgress({ ...charge, dueAt: noon("2026-11-29") }, now).status).toBe("OVERDUE");
    expect(chargeProgress({ ...charge, dueAt: noon("2026-11-30") }, now).status).toBe("PENDING");
  });

  it("keeps the stored status once there are installments", () => {
    const progress = chargeProgress({
      status: "PENDING",
      amountCents: 60000,
      dueAt: noon("2026-01-01"),
      installments: [
        { amountCents: 20000, status: "PAID" },
        { amountCents: 20000, status: "PENDING" },
        { amountCents: 20000, status: "PENDING" },
      ],
    }, now);

    expect(progress).toEqual({ status: "PENDING", paidCents: 20000 });
  });

  it("counts the full amount of a paid charge", () => {
    expect(chargeProgress({ status: "PAID", amountCents: 12550, dueAt: noon("2026-01-01"), installments: [] }, now))
      .toEqual({ status: "PAID", paidCents: 12550 });
  });
});
