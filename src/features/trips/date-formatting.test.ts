import { afterEach, describe, expect, it } from "vitest";

import { formatTripDates, type Trip } from "./trip";

const originalTimeZone = process.env.TZ;
const trip: Trip = {
  id: "trip-1",
  slug: "trip-1",
  name: "Viagem",
  startsAt: "2011-12-30",
  endsAt: "2011-12-31",
  locationName: "",
  address: "",
  mapUrl: "", state: "", city: "", whatsappGroupUrl: "",
  createdAt: "2011-01-01T00:00:00Z",
};

afterEach(() => {
  if (originalTimeZone === undefined) {
    delete process.env.TZ;
  } else {
    process.env.TZ = originalTimeZone;
  }
});

describe("trip date formatting", () => {
  it.each(["UTC", "America/Sao_Paulo", "Pacific/Apia"])(
    "preserves calendar dates in %s, including locally skipped days",
    (timeZone) => {
      process.env.TZ = timeZone;

      expect(formatTripDates(trip)).toBe("30–31 dez. 2011");
      expect(formatTripDates({ ...trip, endsAt: "" })).toBe("30 dez. 2011");
      expect(formatTripDates({ ...trip, startsAt: "", endsAt: "2011-12-30" })).toBe("30 dez. 2011");
    },
  );

  it("shortens a range within a month or a year, as the trip cards show it", () => {
    expect(formatTripDates({ startsAt: "2027-01-22", endsAt: "2027-01-25" })).toBe("22–25 jan. 2027");
    expect(formatTripDates({ startsAt: "2027-02-06", endsAt: "2027-02-10" })).toBe("06–10 fev. 2027");
    expect(formatTripDates({ startsAt: "2027-01-30", endsAt: "2027-02-02" })).toBe("30 jan. – 02 fev. 2027");
    expect(formatTripDates({ startsAt: "2026-12-30", endsAt: "2027-01-02" })).toBe("30 dez. 2026 – 02 jan. 2027");
    expect(formatTripDates({ startsAt: "2027-05-01", endsAt: "2027-05-01" })).toBe("01 mai. 2027");
  });

  it("labels trips without dates", () => {
    expect(formatTripDates({ ...trip, startsAt: "", endsAt: "" })).toBe("Datas a definir");
  });
});
