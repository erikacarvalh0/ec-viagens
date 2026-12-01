import { describe, expect, it } from "vitest";

import { describeTravelChoices, getCoordinationGroups } from "./coordination";

const travel = (fields: Partial<{
  needsRide: boolean;
  offersRide: boolean;
  rideOutbound: boolean;
  rideReturn: boolean;
  shareUber: boolean;
  interestedVan: boolean;
}>) => ({
  needsRide: false,
  offersRide: false,
  rideOutbound: false,
  rideReturn: false,
  shareUber: false,
  interestedVan: false,
  ...fields,
});

const members = [
  { id: "ana", name: "Ana", travel: travel({ needsRide: true, shareUber: true }) },
  { id: "bia", name: "Bia", travel: travel({ offersRide: true, rideOutbound: true, interestedVan: true }) },
  { id: "clara", name: "Clara", travel: null },
  { id: "duda", name: "Duda", travel: travel({ needsRide: true, interestedVan: true }) },
];
const ids = (group: { people: Array<{ id: string }> }) => group.people.map((member) => member.id);

describe("ride coordination", () => {
  it("shows ride seekers, herself included, to whoever offers a ride", () => {
    const groups = getCoordinationGroups(members, "bia");
    expect(ids(groups.rideSeekers)).toEqual(["ana", "duda"]);
    expect(groups.rideSeekers.restricted).toBe(false);
    expect(ids(groups.rideOffers)).toEqual(["bia"]);
    expect(groups.rideOffers.restricted).toBe(true);
  });

  it("shows ride offers to whoever needs a ride, and herself in the seekers", () => {
    const groups = getCoordinationGroups(members, "ana");
    expect(ids(groups.rideOffers)).toEqual(["bia"]);
    expect(groups.rideOffers.restricted).toBe(false);
    // Ana does not offer rides: among the seekers she sees only herself.
    expect(ids(groups.rideSeekers)).toEqual(["ana"]);
    expect(groups.rideSeekers.restricted).toBe(true);
  });

  it("shows the Uber and van groups to those in them", () => {
    expect(ids(getCoordinationGroups(members, "ana").uberSharing)).toEqual(["ana"]);
    expect(ids(getCoordinationGroups(members, "bia").vanInterested)).toEqual(["bia", "duda"]);
    expect(getCoordinationGroups(members, "bia").uberSharing).toEqual({ people: [], restricted: true });
  });

  it("shows nobody else to someone with no travel choices, or outside the trip", () => {
    for (const viewer of ["clara", "not-in-trip"]) {
      const groups = getCoordinationGroups(members, viewer);
      for (const group of Object.values(groups)) expect(group).toEqual({ people: [], restricted: true });
    }
  });

  it("shows every list in full to admins", () => {
    const groups = getCoordinationGroups(members, "clara", true);
    expect(ids(groups.rideSeekers)).toEqual(["ana", "duda"]);
    expect(ids(groups.rideOffers)).toEqual(["bia"]);
    expect(ids(groups.uberSharing)).toEqual(["ana"]);
    expect(ids(groups.vanInterested)).toEqual(["bia", "duda"]);
    expect(Object.values(groups).every((group) => !group.restricted)).toBe(true);
  });
});

describe("describeTravelChoices", () => {
  it.each([
    [null, "nenhuma opção marcada"],
    [travel({}), "nenhuma opção marcada"],
    [travel({ needsRide: true }), "precisa de carona"],
    [travel({ shareUber: true, interestedVan: true }), "quer compartilhar Uber, tem interesse em van"],
    [travel({ offersRide: true, rideOutbound: true, rideReturn: true }), "oferece carona (ida e volta)"],
    [travel({ offersRide: true, rideReturn: true }), "oferece carona (volta)"],
  ])("describes %j as %j", (choices, text) => {
    expect(describeTravelChoices(choices)).toBe(text);
  });
});
