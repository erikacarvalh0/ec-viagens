import { describe, expect, it } from "vitest";

import { formatTripDatesLong, tripDayCount, tripSubtitle } from "./trip";

describe("formatTripDatesLong", () => {
  it("writes the dates out as the trip pages show them", () => {
    expect(formatTripDatesLong({ startsAt: "2027-01-22", endsAt: "2027-01-25" })).toBe("22 a 25 de janeiro de 2027");
    expect(formatTripDatesLong({ startsAt: "2027-01-30", endsAt: "2027-02-02" })).toBe("30 de janeiro a 2 de fevereiro de 2027");
    expect(formatTripDatesLong({ startsAt: "2026-12-30", endsAt: "2027-01-02" })).toBe("30 de dezembro de 2026 a 2 de janeiro de 2027");
    expect(formatTripDatesLong({ startsAt: "2027-05-01", endsAt: "2027-05-01" })).toBe("1 de maio de 2027");
    expect(formatTripDatesLong({ startsAt: "", endsAt: "2027-05-01" })).toBe("1 de maio de 2027");
    expect(formatTripDatesLong({ startsAt: "", endsAt: "" })).toBe("Datas a definir");
  });
});

describe("tripDayCount", () => {
  it("counts both ends, and needs both dates", () => {
    expect(tripDayCount({ startsAt: "2027-01-22", endsAt: "2027-01-25" })).toBe(4);
    expect(tripDayCount({ startsAt: "2027-05-01", endsAt: "2027-05-01" })).toBe(1);
    expect(tripDayCount({ startsAt: "2027-05-01", endsAt: "" })).toBeNull();
  });
});

describe("tripSubtitle", () => {
  it("joins destination, dates and the ending, leaving out what isn't set", () => {
    expect(tripSubtitle({ locationName: "Ibiúna, SP", startsAt: "2027-01-22", endsAt: "2027-01-25" }, "Você administra esta viagem."))
      .toBe("Ibiúna, SP · 22 a 25 de janeiro de 2027 · Você administra esta viagem.");
    expect(tripSubtitle({ locationName: "", startsAt: "", endsAt: "" }, "Viagem arquivada")).toBe("Viagem arquivada");
  });
});
