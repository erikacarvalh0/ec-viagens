import { describe, expect, it } from "vitest";

import { calendarDateToUtcNoon, isCalendarDate, toDateInputValue } from "./dates";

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

  it.each(["2027-02-28", "2028-02-29", "0001-01-01"])("accepts the calendar date %s", (value) => {
    expect(isCalendarDate(value)).toBe(true);
  });

  it.each(["", "2027-02-29", "2027-13-01", "2027-1-5", "0000-01-01", "2027-01-01T00:00"])("rejects %j as a calendar date", (value) => {
    expect(isCalendarDate(value)).toBe(false);
  });

  it("returns an empty input value for missing dates", () => {
    expect(toDateInputValue(null)).toBe("");
    expect(toDateInputValue(undefined)).toBe("");
  });
});
