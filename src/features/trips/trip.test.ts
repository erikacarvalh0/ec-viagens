import { describe, expect, it } from "vitest";

import { tripDraftSchema, tripDraftToData } from "./trip";

const draft = {
  name: "Encontrão 2027",
  startsAt: "2027-01-10",
  endsAt: "2027-01-15",
  locationName: "Ibiúna",
  mapUrl: "",
};

describe("trip validation", () => {
  it("accepts a valid trip", () => {
    expect(tripDraftSchema.safeParse(draft).success).toBe(true);
  });

  it("requires a meaningful trip name", () => {
    expect(tripDraftSchema.safeParse({ ...draft, name: "a" }).success).toBe(false);
  });

  it("rejects a return date before departure", () => {
    expect(
      tripDraftSchema.safeParse({ ...draft, endsAt: "2027-01-09" }).success,
    ).toBe(false);
  });

  it("rejects excessively long map links", () => {
    expect(tripDraftSchema.safeParse({
      ...draft,
      mapUrl: `https://example.com/${"a".repeat(2048)}`,
    }).success).toBe(false);
  });

  it("rejects insecure map links", () => {
    expect(
      tripDraftSchema.safeParse({
        ...draft,
        mapUrl: "http://example.com/map",
      }).success,
    ).toBe(false);
  });
});

describe("trip draft mapping", () => {
  it("stores dates at noon UTC and empty optional fields as null", () => {
    expect(tripDraftToData({ ...draft, startsAt: "", locationName: "" })).toEqual({
      name: "Encontrão 2027",
      startsAt: null,
      endsAt: new Date("2027-01-15T12:00:00Z"),
      locationName: null,
      mapUrl: null,
    });
  });
});
