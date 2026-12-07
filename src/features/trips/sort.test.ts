import { describe, expect, it } from "vitest";
import { sortTrips, sortTripsByPriority } from "./sort";
import type { Trip } from "./trip";
const trip = (id: string, startsAt: string): Trip => ({ id, slug: id, name: id, startsAt, endsAt: "", locationName: "", address: "", mapUrl: "", state: "", city: "", whatsappGroupUrl: "", createdAt: "" });
describe("trip sorting", () => {
  const trips = [trip("late", "2027-12-01"), trip("undated", ""), trip("early", "2027-01-01")];
  it("sorts upcoming trips by earliest start date", () => {
    expect(sortTrips(trips, "date-asc").map(x => x.id)).toEqual(["early", "late", "undated"]);
  });
  it("sorts by latest start date with undated trips last", () => {
    expect(sortTrips(trips, "date-desc").map(x => x.id)).toEqual(["late", "early", "undated"]);
  });
  it("does not mutate the original trips", () => {
    sortTrips(trips, "date-asc");
    expect(trips[0].id).toBe("late");
  });
});

it("sorts sidebar options by departure date with undated trips last", () => {
  const trips = [{ startsAt: "" }, { startsAt: "2027-03-01" }, { startsAt: "2027-01-01" }];
  expect(sortTrips(trips, "date-asc").map((trip) => trip.startsAt)).toEqual(["2027-01-01", "2027-03-01", ""]);
});

describe("trip date priority", () => {
  const today = "2026-12-02";
  const trips = [
    { id: "past", startsAt: "2026-10-01", endsAt: "2026-10-03" },
    { id: "future", startsAt: "2027-01-01" },
    { id: "undated" },
    { id: "ongoing", startsAt: "2026-11-30", endsAt: today },
    { id: "today", startsAt: today },
    { id: "recent", startsAt: "2026-12-01" },
  ];
  it("prioritizes ongoing trips including both date boundaries", () => {
    expect(sortTripsByPriority(trips, today).map((trip) => trip.id)).toEqual([
      "ongoing", "today", "future", "undated", "recent", "past",
    ]);
  });
  it("keeps ongoing trips first and completed trips last in descending order", () => {
    expect(sortTripsByPriority(trips, today, "date-desc").map((trip) => trip.id)).toEqual([
      "ongoing", "today", "future", "undated", "recent", "past",
    ]);
  });
});
