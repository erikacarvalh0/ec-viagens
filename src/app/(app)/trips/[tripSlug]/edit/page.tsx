import { PageHeading } from "@/components/PageHeading";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { deletionBlockers } from "@/features/trips/deletion-blockers";
import { DeleteTripButton } from "@/features/trips/DeleteTripButton";
import { EditTripForm } from "@/features/trips/EditTripForm";
import { tripDataToDraft } from "@/features/trips/trip";

type PageProps = { params: Promise<{ tripSlug: string }> };

/** Editing a trip (layout 09), for its admins; deleting it starts here too. */
export default async function EditTripPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug, { adminOnly: true });
  const trip = membership.trip;
  return (
    <main className="trip-page">
      <PageHeading title="Os detalhes do próximo encontro." description={`${trip.name} · Alterações disponíveis apenas para administradores.`} />
      <EditTripForm
        tripId={trip.id}
        tripName={trip.name}
        slug={tripSlug}
        initial={{
          ...tripDataToDraft(trip),
          themeColor: trip.themeColor ?? "",
        }}
      />
      <div className="trip-page__danger">
        <DeleteTripButton
          tripId={trip.id}
          tripName={trip.name}
          slug={tripSlug}
          archived={Boolean(trip.archivedAt)}
          blockers={await deletionBlockers(trip.id)}
        />
      </div>
    </main>
  );
}
