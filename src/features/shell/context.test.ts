import { describe, expect, it } from "vitest";

import { resolveShellContext, type ShellTrip } from "./context";

const trips: ShellTrip[] = [
  { slug: "encontrao", name: "Encontrão 2027", role: "ADMIN", responsible: false, archived: false },
  { slug: "serra", name: "Serra", role: "MEMBER", responsible: true, archived: true },
  { slug: "praia", name: "Praia", role: "MEMBER", responsible: false, archived: false },
];

describe("resolveShellContext", () => {
  it("places space pages under Meu espaço or Minha conta", () => {
    expect(resolveShellContext("/dashboard", trips)).toEqual({ trip: null, active: "overview", crumbs: ["Meu espaço", "Visão geral"] });
    expect(resolveShellContext("/payments", trips).active).toBe("payments");
    expect(resolveShellContext("/settings/profile", trips)).toEqual({ trip: null, active: null, crumbs: ["Minha conta", "Meu perfil"] });
  });

  it("puts a trip's pages in its context, with the role it has there", () => {
    const context = resolveShellContext("/trips/encontrao/payments/report", trips);
    expect(context.trip?.shellRole).toBe("admin");
    expect(context.active).toBe("payments");
    expect(context.crumbs).toEqual(["Encontrão 2027", "Relatório financeiro"]);
    expect(resolveShellContext("/trips/praia/travel", trips).trip?.shellRole).toBe("participant");
  });

  it("counts a member with a title as responsible, and archived trips as history", () => {
    const context = resolveShellContext("/trips/serra/overview", trips);
    expect(context.trip?.shellRole).toBe("responsible");
    expect(context.active).toBe("history");
    // Its page is reached from the history (layout 34); its other pages keep the trip's name.
    expect(context.crumbs).toEqual(["Histórico", "Serra"]);
    expect(resolveShellContext("/trips/serra/travel", trips).crumbs).toEqual(["Serra", "Meu transporte"]);
  });

  it("reveals nothing about a trip the user is not in", () => {
    expect(resolveShellContext("/trips/secreta/overview", trips)).toEqual({ trip: null, active: null, crumbs: ["Meu espaço", "Viagem"] });
  });
});
