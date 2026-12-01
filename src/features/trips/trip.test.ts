import { describe, expect, it } from "vitest";

import { tripDraftErrors, tripDraftSchema, tripDraftToData } from "./trip";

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

describe("tripDraftErrors", () => {
  const draft = { name: "Retiro", startsAt: "", endsAt: "", locationName: "", mapUrl: "" };

  it("has no messages for a valid draft", () => {
    expect(tripDraftErrors(draft)).toEqual({});
  });

  it("gives one message per invalid field", () => {
    expect(tripDraftErrors({ ...draft, name: "ab", startsAt: "2027-01-10", endsAt: "2027-01-05", mapUrl: "http://x" })).toEqual({
      name: "Informe um nome com pelo menos 3 caracteres.",
      endsAt: "A data de volta não pode ser anterior à data de ida.",
      mapUrl: "Informe um link HTTPS válido para o mapa.",
    });
  });
});
