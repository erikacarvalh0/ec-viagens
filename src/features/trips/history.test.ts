import { describe, expect, it } from "vitest";

import { filterTripsByArchive } from "./history";
import type { Trip } from "./trip";

const trip = (id: string, archivedAt: string | null): Trip => ({
  id, slug: id, name: id, startsAt: "", endsAt: "", locationName: "", address: "", mapUrl: "", state: "", city: "", whatsappGroupUrl: "",
  createdAt: "2026-01-01T00:00:00.000Z", archivedAt,
});

describe("member trip history", () => {
  const trips = [trip("active", null), trip("old", "2026-02-01T00:00:00.000Z")];

  it("shows archived trips to members in the history view", () => {
    expect(filterTripsByArchive(trips, true).map(({ id }) => id)).toEqual(["old"]);
  });

  it("keeps active trips separate without mutating memberships", () => {
    expect(filterTripsByArchive(trips, false).map(({ id }) => id)).toEqual(["active"]);
    expect(trips).toHaveLength(2);
  });

});
