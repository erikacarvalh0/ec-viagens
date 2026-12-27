import { describe, expect, it } from "vitest";
import { financialReportCsv } from "./export";
describe("financial CSV export", () => {
  it("escapes formulas and CSV delimiters in participant names", () => {
    const csv = financialReportCsv([{ name: '=IMPORT("x")', expectedCents: 1250, paidCents: 500, outstandingCents: 750 }]);
    expect(csv).toContain('"\'=IMPORT(""x"")"');
    expect(csv).toContain("12,50;5,00;7,50");
  });
  it("includes a UTF-8 BOM and header", () => {
    expect(financialReportCsv([])).toBe("\uFEFFParticipante;Previsto (BRL);Pago (BRL);A receber (BRL)\r\nTOTAL;0,00;0,00;0,00\r\n");
  });
  it("includes totals for all exported participants", () => {
    const csv = financialReportCsv([
      { name: "Ana", expectedCents: 1200, paidCents: 200, outstandingCents: 1000 },
      { name: "Bia", expectedCents: 300, paidCents: 300, outstandingCents: 0 },
    ]);
    expect(csv).toContain("TOTAL;15,00;5,00;10,00");
  });
  it.each([
    ["fractional", 1.5],
    ["unsafe", Number.MAX_SAFE_INTEGER + 1],
    ["negative", -1],
  ])("rejects %s amounts", (_, cents) => {
    expect(() => financialReportCsv([
      { name: "Ana", expectedCents: cents, paidCents: 0, outstandingCents: cents },
    ])).toThrow("Invalid export amount.");
  });
  it("rejects totals that exceed the safe integer range", () => {
    const row = { name: "Ana", expectedCents: Number.MAX_SAFE_INTEGER, paidCents: 0, outstandingCents: 0 };
    expect(() => financialReportCsv([row, row])).toThrow("Invalid export amount.");
  });
});
