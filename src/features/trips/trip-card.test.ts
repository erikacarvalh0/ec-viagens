import { describe, expect, it } from "vitest";

import { daysUntil, nextTripId, roleContextText, tripCardProps, type TripSummary } from "./trip-card";

const trip = (overrides: Partial<TripSummary>): TripSummary => ({
  id: "t", slug: "encontrao-2027", name: "Encontrão 2027", startsAt: "", endsAt: "", locationName: "",
  address: "", mapUrl: "", state: "", city: "", whatsappGroupUrl: "", createdAt: "2026-01-01T00:00:00.000Z", archivedAt: null,
  role: "participant", memberCount: 1,
  ...overrides,
});
const today = "2026-12-01";

describe("nextTripId", () => {
  it("picks the active trip starting soonest, from today on", () => {
    const trips = [
      trip({ id: "past", startsAt: "2026-11-30" }),
      trip({ id: "later", startsAt: "2027-02-06" }),
      trip({ id: "soon", startsAt: "2027-01-22" }),
      trip({ id: "undated" }),
      trip({ id: "archived", startsAt: "2026-12-10", archivedAt: "2026-11-01T00:00:00.000Z" }),
    ];
    expect(nextTripId(trips, today)).toBe("soon");
    expect(nextTripId([trip({ id: "today", startsAt: today })], today)).toBe("today");
  });

  it("has none when no active trip has a future date", () => {
    expect(nextTripId([trip({ startsAt: "2026-01-01" }), trip({})], today)).toBeNull();
  });
});

describe("tripCardProps", () => {
  it("highlights the next trip with its countdown", () => {
    const props = tripCardProps(
      trip({ role: "admin", startsAt: "2027-01-22", endsAt: "2027-01-25", locationName: "Ibiúna, SP", memberCount: 12 }),
      { next: true, today },
    );
    expect(props).toMatchObject({
      variant: "primary",
      role: "Administradora",
      eyebrow: "SUA PRÓXIMA VIAGEM",
      location: "Ibiúna, SP",
      dates: "22–25 jan. 2027",
      people: "12 participantes",
      supporting: "Faltam 52 dias. Já está chegando!",
      actionLabel: "Ver viagem",
      href: "/trips/encontrao-2027/overview",
    });
    expect(daysUntil("2027-01-22", today)).toBe(52);
  });

  it("shows other active trips as planned, without inventing missing details", () => {
    expect(tripCardProps(trip({ role: "responsible" }), { next: false, today })).toMatchObject({
      variant: "secondary",
      role: "Responsável",
      eyebrow: "EM PLANEJAMENTO",
      location: "Destino a definir",
      dates: "Datas a definir",
      people: "1 participante",
      supporting: "Mais um encontro para a memória.",
    });
    // Only the next trip counts the days.
    expect(tripCardProps(trip({ startsAt: "2027-02-06" }), { next: false, today }).supporting).toBe("Mais um encontro para a memória.");
    expect(tripCardProps(trip({ startsAt: "2026-12-02" }), { next: true, today }).supporting).toBe("Falta 1 dia. Já está chegando!");
    expect(tripCardProps(trip({ startsAt: today }), { next: true, today }).supporting).toBe("É hoje! Boa viagem.");
  });

  it("dates archived trips by the month they happened", () => {
    expect(tripCardProps(trip({ startsAt: "2026-07-17", archivedAt: "2026-08-01T00:00:00.000Z" }), { next: false, today })).toMatchObject({
      variant: "archived",
      role: "Arquivada",
      eyebrow: "JULHO DE 2026",
      supporting: "Uma história para revisitar.",
      actionLabel: "Ver histórico",
    });
    expect(tripCardProps(trip({ archivedAt: "2026-03-05T00:00:00.000Z" }), { next: false, today }).eyebrow).toBe("MARÇO DE 2026");
  });
});

describe("roleContextText", () => {
  it("names the trips administered and joined when the user has both", () => {
    expect(roleContextText([
      trip({ name: "Encontrão 2027", role: "admin" }),
      trip({ name: "Carnaval entre amigos" }),
      trip({ name: "Réveillon", role: "responsible" }),
    ])).toBe("Você administra Encontrão 2027 e participa de Carnaval entre amigos e Réveillon. As permissões são independentes.");
  });

  it("says nothing with a single kind of role or for archived trips", () => {
    expect(roleContextText([trip({ role: "admin" }), trip({ role: "admin" })])).toBeNull();
    expect(roleContextText([trip({ role: "admin" }), trip({ archivedAt: "2026-01-01T00:00:00.000Z" })])).toBeNull();
  });
});
