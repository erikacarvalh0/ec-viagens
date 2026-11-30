import { describe, expect, it } from "vitest";

import { calendarDateToUtcNoon, toDateInputValue } from "./dates";

describe("calendar dates", () => {
  it("stores a calendar date at noon UTC", () => {
    expect(calendarDateToUtcNoon("2027-05-10").toISOString()).toBe("2027-05-10T12:00:00.000Z");
  });

  it("keeps the same day when rendered in Brazil", () => {
    expect(
      calendarDateToUtcNoon("2027-01-01").toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
    ).toBe("01/01/2027");
  });

  it("round-trips through a date input value", () => {
    expect(toDateInputValue(calendarDateToUtcNoon("2027-12-31"))).toBe("2027-12-31");
  });

  it("returns an empty input value for missing dates", () => {
    expect(toDateInputValue(null)).toBe("");
    expect(toDateInputValue(undefined)).toBe("");
  });
});
