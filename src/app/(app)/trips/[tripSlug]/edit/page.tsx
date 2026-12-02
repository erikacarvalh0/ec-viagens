import Link from "next/link";

import { PageHeading } from "@/components/PageHeading";
import { toDateInputValue } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { EditTripForm } from "@/features/trips/EditTripForm";
import { DeleteTripForm } from "@/features/trips/DeleteTripForm";

type PageProps = {
  params: Promise<{ tripSlug: string }>;
  searchParams: Promise<{ salvo?: string }>;
};

export default async function EditTripPage({ params, searchParams }: PageProps) {
  const { tripSlug } = await params;
  const { salvo } = await searchParams;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug, { adminOnly: true });
  const tripId = membership.trip.id;
  const trip = membership.trip;
  // The same rules as deleteEmptyTrip, which checks them again when deleting.
  const [photoCount, chargeCount] = await Promise.all([
    prisma.photo.count({ where: { tripId } }),
    prisma.charge.count({ where: { plan: { tripId } } }),
  ]);
  return (
    <main className="members-page">
      <PageHeading title="Os detalhes do próximo encontro." description={`${trip.name} · Editar viagem.`} />
      <EditTripForm
        tripId={tripId}
        slug={tripSlug}
        saved={salvo === "1"}
        initial={{
          name: trip.name,
          startsAt: toDateInputValue(trip.startsAt),
          endsAt: toDateInputValue(trip.endsAt),
          locationName: trip.locationName ?? "",
          address: trip.address ?? "",
          mapUrl: trip.mapUrl ?? "",
        }}
      />
      {photoCount === 0 && chargeCount === 0 ? <DeleteTripForm tripId={tripId} /> : (
        <section aria-labelledby="delete-trip-heading">
          <h2 id="delete-trip-heading">Excluir viagem</h2>
          <p>Esta viagem não pode ser excluída:</p>
          <ul>
            {chargeCount > 0 && (
              <li>
                Ela tem cobranças, e o histórico financeiro precisa ser preservado. Se a viagem não vai
                acontecer, você pode <Link href={`/trips/${tripSlug}/overview`}>arquivá-la na visão geral</Link>.
              </li>
            )}
            {photoCount > 0 && (
              <li>Ela tem fotos na galeria. Para excluí-la, <Link href={`/trips/${tripSlug}/photos`}>remova as fotos</Link> primeiro.</li>
            )}
          </ul>
        </section>
      )}
    </main>
  );
}
