import { describe, expect, it } from "vitest";

import { formatCpf, isValidCpf, normalizeCpf } from "./cpf";

describe("CPF helpers", () => {
  it("keeps only digits", () => {
    expect(normalizeCpf(" 529.982.247-25 ")).toBe("52998224725");
  });

  it.each(["52998224725", "11144477735", "12345678909"])("accepts the valid CPF %s", (cpf) => {
    expect(isValidCpf(cpf)).toBe(true);
  });

  it.each([
    ["wrong first check digit", "52998224715"],
    ["wrong second check digit", "52998224724"],
    ["repeated digits", "11111111111"],
    ["too short", "5299822472"],
    ["too long", "529982247250"],
    ["punctuation", "529.982.247-25"],
    ["empty", ""],
  ])("rejects %s", (_reason, cpf) => {
    expect(isValidCpf(cpf)).toBe(false);
  });

  it("formats digits for display", () => {
    expect(formatCpf("52998224725")).toBe("529.982.247-25");
  });
});
