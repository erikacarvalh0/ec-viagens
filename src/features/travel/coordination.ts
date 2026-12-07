type TravelChoices = {
  needsRide: boolean;
  offersRide: boolean;
  rideOutbound: boolean;
  rideReturn: boolean;
  shareUber: boolean;
  interestedVan: boolean;
};

export type CoordinationMember = {
  id: string;
  name: string;
  travel: TravelChoices | null;
};

/**
 * Who appears in each ride list for the person viewing the page. Admins and
 * the people a list concerns see everyone in it: ride seekers show to those
 * needing or offering a ride, offers to those needing one, and the Uber and
 * van groups to those in them. The group page hides a list that does not
 * concern the viewer (`restricted`); in it they would see only themselves.
 * The same rule decides who sees the WhatsApp links in a list.
 */
export function getCoordinationGroups<T extends CoordinationMember>(
  members: T[],
  currentMemberId: string,
  isAdmin = false,
) {
  const mine = members.find((member) => member.id === currentMemberId)?.travel;
  const group = (inList: (travel: TravelChoices) => boolean, concernsViewer: boolean) => {
    const people = members.filter((member) => member.travel && inList(member.travel));
    const seesAll = isAdmin || concernsViewer;
    return {
      people: seesAll ? people : people.filter((member) => member.id === currentMemberId),
      restricted: !seesAll,
    };
  };

  return {
    rideSeekers: group((travel) => travel.needsRide, Boolean(mine?.offersRide || mine?.needsRide)),
    rideOffers: group((travel) => travel.offersRide, Boolean(mine?.needsRide)),
    uberSharing: group((travel) => travel.shareUber, Boolean(mine?.shareUber)),
    vanInterested: group((travel) => travel.interestedVan, Boolean(mine?.interestedVan)),
  };
}

/** What a participant marked, for the admins' summary. */
export function describeTravelChoices(travel: TravelChoices | null) {
  if (!travel) return "nenhuma opção marcada";
  const legs = [travel.rideOutbound && "ida", travel.rideReturn && "volta"].filter(Boolean).join(" e ");
  const choices = [
    travel.needsRide && "precisa de carona",
    travel.offersRide && (legs ? `oferece carona (${legs})` : "oferece carona"),
    travel.shareUber && "quer compartilhar Uber",
    travel.interestedVan && "tem interesse em van",
  ].filter(Boolean);
  return choices.length ? choices.join(", ") : "nenhuma opção marcada";
}
