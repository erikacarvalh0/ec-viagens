import { PageHeading } from "@/components/PageHeading";
import { LinkButton, Notice } from "@/design-system";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { matchSavedLocation } from "@/features/profile/locations";
import { TravelForm } from "@/features/travel/TravelForm";
import { tripPath } from "@/features/trips/path";
import { toDateInputValue } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ tripSlug: string }> };

/** Layout 17: the person's own travel, leg by leg. The group's lists are on /travel/group. */
export default async function TravelPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const current = await getTripMemberBySlugOrNotFound(tripSlug);

  const [travel, currentUser] = await Promise.all([
    prisma.travelInfo.findUnique({ where: { memberId: current.id } }),
    prisma.user.findUniqueOrThrow({
      where: { id: current.userId },
      select: { city: true, state: true, whatsapp: true },
    }),
  ]);
  const isAdmin = current.role === "ADMIN";

  const profile = {
    // Older profiles may hold a state or city typed by hand.
    ...matchSavedLocation(currentUser.state, currentUser.city),
    whatsapp: currentUser.whatsapp ?? "",
    // Before anything is saved, the dates start as the trip's own.
    outboundAt: toDateInputValue(travel ? travel.outboundAt : current.trip.startsAt),
    outboundPeriod: travel?.outboundPeriod ?? "",
    outboundOrigin: travel?.outboundOrigin ?? "",
    returnAt: toDateInputValue(travel ? travel.returnAt : current.trip.endsAt ?? current.trip.startsAt),
    returnPeriod: travel?.returnPeriod ?? "",
    returnOrigin: travel?.returnOrigin ?? "",
    transportMode: travel?.transportMode ?? "",
    needsRide: travel?.needsRide ?? false,
    interestedVan: travel?.interestedVan ?? false,
    shareUber: travel?.shareUber ?? false,
    offersRide: travel?.offersRide ?? false,
    rideOutbound: travel?.rideOutbound ?? false,
    rideReturn: travel?.rideReturn ?? false,
  };

  return (
    <main className="members-page travel-page">
      <PageHeading
        title="Como você vai viver essa viagem?"
        description={`${current.trip.name} · Informe seus deslocamentos. Ida e retorno podem ser diferentes.`}
        action={<LinkButton variant="secondary" href={tripPath(tripSlug, "travel/group")}>Transporte do grupo</LinkButton>}
      />
      <TravelForm isAdmin={isAdmin} profile={profile} tripId={current.trip.id} tripLocation={current.trip.locationName ?? ""} saved={Boolean(travel)} />
      <Notice title="A organização começa com suas informações">
        Você edita somente seu deslocamento. As preferências ajudam o grupo a combinar o transporte, sem contratação pela plataforma.
      </Notice>
    </main>
  );
}
