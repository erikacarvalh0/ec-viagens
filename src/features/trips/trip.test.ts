import { describe, expect, it } from "vitest";

import { tripDraftErrors, tripDraftSchema, tripDraftToData } from "./trip";

const draft = {
  name: "Encontrão 2027",
  startsAt: "2027-01-10",
  endsAt: "2027-01-15",
  locationName: "Ibiúna",
  address: "",
  mapUrl: "",
  state: "",
  city: "",
  whatsappGroupUrl: "",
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
      address: null,
      mapUrl: null,
      state: null,
      city: null,
      whatsappGroupUrl: null,
    });
  });

  it("keeps the city only with its state", () => {
    expect(tripDraftToData({ ...draft, state: "SP", city: "Ibiúna" })).toMatchObject({ state: "SP", city: "Ibiúna" });
  });
});

describe("trip city, state and WhatsApp group", () => {
  it("accepts a state from the list and refuses others", () => {
    expect(tripDraftSchema.safeParse({ ...draft, state: "SP" }).success).toBe(true);
    expect(tripDraftErrors({ ...draft, state: "XX" })).toEqual({ state: "Escolha um estado da lista." });
  });

  it("asks for the state before the city", () => {
    expect(tripDraftErrors({ ...draft, city: "Ibiúna" })).toEqual({ city: "Escolha o estado antes da cidade." });
  });

  it("accepts only WhatsApp group invite links", () => {
    expect(tripDraftSchema.safeParse({ ...draft, whatsappGroupUrl: "https://chat.whatsapp.com/AbC123" }).success).toBe(true);
    for (const url of ["http://chat.whatsapp.com/AbC123", "https://example.com/AbC123", "https://chat.whatsapp.com/", "texto"]) {
      expect(tripDraftErrors({ ...draft, whatsappGroupUrl: url })).toEqual({
        whatsappGroupUrl: "Cole o link de convite do grupo (https://chat.whatsapp.com/...).",
      });
    }
  });
});

describe("tripDraftErrors", () => {
  const draft = { name: "Retiro", startsAt: "", endsAt: "", locationName: "", address: "", mapUrl: "", state: "", city: "", whatsappGroupUrl: "" };

  it("keeps the address, up to 200 characters", () => {
    expect(tripDraftToData(tripDraftSchema.parse({ ...draft, address: " Estrada dos Ipês, 120 " })).address).toBe("Estrada dos Ipês, 120");
    expect(tripDraftErrors({ ...draft, address: "a".repeat(201) })).toEqual({
      address: "O endereço deve ter no máximo 200 caracteres.",
    });
  });

  it("accepts a draft without an address, from a form loaded before the field existed", () => {
    const older: Partial<typeof draft> = { ...draft };
    delete older.address;
    expect(tripDraftSchema.parse(older).address).toBe("");
  });

  it("has no messages for a valid draft", () => {
    expect(tripDraftErrors(draft)).toEqual({});
  });

  it("gives one message per invalid field", () => {
    expect(tripDraftErrors({ ...draft, name: "ab", startsAt: "2027-01-10", endsAt: "2027-01-05", mapUrl: "http://x" })).toEqual({
      name: "Informe um nome com pelo menos 3 caracteres.",
      endsAt: "A data de retorno não pode ser anterior à data de ida.",
      mapUrl: "Informe um link HTTPS válido para o mapa.",
    });
  });
});
