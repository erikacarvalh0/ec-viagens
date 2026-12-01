
import { PageHeading } from "@/components/PageHeading";
import { Card } from "@/design-system";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { describeTravelChoices, getCoordinationGroups } from "@/features/travel/coordination";
import { countRideDirections } from "@/features/travel/ride-counts";
import { TravelForm } from "@/features/travel/TravelForm";
import { RideOfferList } from "@/features/travel/RideOfferList";
import { matchSavedLocation } from "@/features/profile/locations";
import { toDateInputValue } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ tripSlug: string }> };

export default async function TravelPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const current = await getTripMemberBySlugOrNotFound(tripSlug);
  const tripId = current.trip.id;

  // Only retrieve the display name for other participants. Their contact
  // details and account credentials are not needed for ride coordination.
  const [members, currentUser] = await Promise.all([
    prisma.tripMember.findMany({
      where: { tripId },
      include: { user: { select: { name: true } }, travel: true },
    }),
    prisma.user.findUniqueOrThrow({
      where: { id: current.userId },
      select: { city: true, state: true, whatsapp: true },
    }),
  ]);
  const currentTravel = members.find((member) => member.id === current.id)?.travel;
  const isAdmin = current.role === "ADMIN";

  const groups = getCoordinationGroups(
    members.map((member) => ({
      id: member.id,
      // Marks the person's own name in the lists.
      name: member.id === current.id ? `${member.user.name} (você)` : member.user.name,
      travel: member.travel,
    })),
    current.id,
    isAdmin,
  );

  // Only numbers, so everyone sees how many rides are offered.
  const rideCounts = countRideDirections(members.filter((member) => member.travel?.offersRide));

  const profile = {
    // Older profiles may hold a state or city typed by hand.
    ...matchSavedLocation(currentUser.state, currentUser.city),
    whatsapp: currentUser.whatsapp ?? "",
    outboundAt: toDateInputValue(currentTravel?.outboundAt),
    outboundPeriod: currentTravel?.outboundPeriod ?? "",
    outboundOrigin: currentTravel?.outboundOrigin ?? "",
    returnAt: toDateInputValue(currentTravel?.returnAt),
    returnPeriod: currentTravel?.returnPeriod ?? "",
    returnOrigin: currentTravel?.returnOrigin ?? "",
    transportMode: currentTravel?.transportMode ?? "",
    needsRide: currentTravel?.needsRide ?? false,
    interestedVan: currentTravel?.interestedVan ?? false,
    shareUber: currentTravel?.shareUber ?? false,
    offersRide: currentTravel?.offersRide ?? false,
    rideOutbound: currentTravel?.rideOutbound ?? false,
    rideReturn: currentTravel?.rideReturn ?? false,
  };

  const sections = [
    { title: "Precisam de carona", group: groups.rideSeekers, note: "A lista completa aparece para quem oferece carona." },
    { title: "Compartilhar Uber", group: groups.uberSharing, note: "A lista aparece para quem também quer compartilhar Uber." },
    { title: "Interessadas em van", group: groups.vanInterested, note: "A lista aparece para quem também tem interesse em van." },
  ];

  return (
    <main className="members-page">
      <PageHeading title="Como você vai viver essa viagem?" description={`${current.trip.name} · Informe seus deslocamentos e combine com o grupo.`} />
      <TravelForm isAdmin={isAdmin} profile={profile} tripId={tripId} tripLocation={current.trip.locationName ?? ""} />

      <p>Ofertas de carona: {rideCounts.outbound} para ida e {rideCounts.return} para volta.</p>
      <section className="travel-groups">
        <RideOfferList
          members={groups.rideOffers.people.map(({ id, name, travel }) => ({ id, name, travel: travel ? { rideOutbound: travel.rideOutbound, rideReturn: travel.rideReturn } : null }))}
          note={groups.rideOffers.restricted ? "A lista completa aparece para quem precisa de carona." : undefined}
        />
        {sections.map(({ title, group, note }) => (
          <Card key={title} padding="md">
            <h2>{title}</h2>
            {group.people.length ? (
              <ul>
                {group.people.map((person) => (
                  <li key={person.id}>{person.name}</li>
                ))}
              </ul>
            ) : (
              !group.restricted && <p>Nenhuma participante neste grupo.</p>
            )}
            {group.restricted && <p className="muted">{note}</p>}
          </Card>
        ))}
      </section>

      {isAdmin && (
        <Card padding="md">
          <h2>Resumo para administradoras</h2>
          <ul>
            {members.map((member) => (
              <li key={member.id}>
                {member.user.name}: {member.travel?.transportMode ?? "transporte não informado"}
                {" — "}
                {describeTravelChoices(member.travel)}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </main>
  );
}
