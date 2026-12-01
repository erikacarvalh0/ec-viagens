
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/design-system";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { getCoordinationGroups } from "@/features/travel/coordination";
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

  const groups = getCoordinationGroups(
    members.map((member) => ({
      id: member.id,
      name: member.user.name,
      travel: member.travel,
    })),
    current.id,
  );

  const rideCounts = countRideDirections(groups.rideOffers);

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
    { title: "Precisam de carona", people: groups.rideSeekers },

    { title: "Compartilhar Uber", people: groups.uberSharing },
    { title: "Interessadas em van", people: groups.vanInterested },
  ];

  return (
    <main className="members-page">
      <PageHeader backHref={`/trips/${tripSlug}/members`} backLabel="Participantes" eyebrow="TRANSPORTE" title={current.trip.name} />
      <TravelForm isAdmin={current.role === "ADMIN"} profile={profile} tripId={tripId} />

      <p>Ofertas de carona: {rideCounts.outbound} para ida e {rideCounts.return} para volta.</p>
      <section className="travel-groups">
        <RideOfferList members={groups.rideOffers.map(({ id, name, travel }) => ({ id, name, travel: travel ? { rideOutbound: travel.rideOutbound, rideReturn: travel.rideReturn } : null }))} />
        {sections.map((section) => (
          <Card key={section.title} padding="md">
            <h2>{section.title}</h2>
            {section.people.length ? (
              <ul>
                {section.people.map((person) => (
                  <li key={person.id}>{person.name}</li>
                ))}
              </ul>
            ) : (
              <p>Nenhuma participante disponível neste grupo.</p>
            )}
          </Card>
        ))}
      </section>

      {current.role === "ADMIN" && (
        <Card padding="md">
          <h2>Resumo para administradoras</h2>
          <ul>
            {members.map((member) => (
              <li key={member.id}>
                {member.user.name}: {member.travel?.transportMode ?? "Transporte não informado"}
                {" — "}
                {member.travel?.needsRide ? "Precisa de carona" : "Sem pedido de carona"}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </main>
  );
}
