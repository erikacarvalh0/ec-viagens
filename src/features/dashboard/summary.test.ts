import { describe, expect, it } from "vitest";

import { shortDate } from "./format";
import { openCharge, transportInformed } from "./summary";

const trip = { name: "Encontrão 2027", slug: "encontrao-2027" };
const now = new Date("2026-12-01T15:00:00Z");
const charge = (overrides: Partial<Parameters<typeof openCharge>[0]> = {}) => ({
  id: "c1", amountCents: 72000, status: "PENDING" as const, dueAt: new Date("2026-12-05T12:00:00Z"),
  installments: [], plan: { name: "Hospedagem" }, ...overrides,
});

describe("openCharge", () => {
  it("is what is left of an open charge, due at its next unpaid installment", () => {
    expect(openCharge(charge({
      installments: [
        { amountCents: 24000, status: "PAID", dueAt: new Date("2026-11-05T12:00:00Z") },
        { amountCents: 24000, status: "PENDING", dueAt: new Date("2026-12-05T12:00:00Z") },
        { amountCents: 24000, status: "PENDING", dueAt: new Date("2027-01-05T12:00:00Z") },
      ],
    }), trip, now)).toEqual({
      id: "c1", tripName: "Encontrão 2027", tripSlug: "encontrao-2027", planName: "Hospedagem",
      outstandingCents: 48000, dueAt: "2026-12-05", status: "PENDING",
    });
  });

  it("ignores a cancelled installment when saying when it is due", () => {
    expect(openCharge(charge({
      installments: [
        { amountCents: 72000, status: "CANCELLED", dueAt: new Date("2026-11-05T12:00:00Z") },
        { amountCents: 72000, status: "PENDING", dueAt: new Date("2026-12-10T12:00:00Z") },
      ],
    }), trip, now)?.dueAt).toBe("2026-12-10");
  });

  it("marks a link nobody paid by the due date as overdue, as the payments page does", () => {
    expect(openCharge(charge({ dueAt: new Date("2026-11-20T12:00:00Z") }), trip, now)?.status).toBe("OVERDUE");
  });

  it("leaves out paid, cancelled and refunded charges", () => {
    for (const status of ["PAID", "CANCELLED", "REFUNDED"] as const) {
      expect(openCharge(charge({ status }), trip, now)).toBeNull();
    }
  });
});

describe("transportInformed", () => {
  it("reads a transport mode as informed, as the admins' travel summary does", () => {
    expect(transportInformed({ transportMode: "Carro" })).toBe(true);
    expect(transportInformed({ transportMode: null })).toBe(false);
    expect(transportInformed({ transportMode: "" })).toBe(false);
    expect(transportInformed(null)).toBe(false);
  });
});

describe("shortDate", () => {
  it("writes a due date as the overview shows it", () => {
    expect(shortDate("2026-12-05")).toBe("05 dez.");
    expect(shortDate("2027-05-01")).toBe("01 mai.");
  });
});
