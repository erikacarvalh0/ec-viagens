import { PageHeader } from "@/components/PageHeader";
import { toDateInputValue } from "@/lib/dates";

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
  return (
    <main className="members-page">
      <PageHeader backHref={`/trips/${tripSlug}/overview`} backLabel="Voltar à viagem" eyebrow="ADMINISTRAÇÃO" title={`Editar ${trip.name}`} />
      <EditTripForm
        tripId={tripId}
        slug={tripSlug}
        saved={salvo === "1"}
        initial={{
          name: trip.name,
          startsAt: toDateInputValue(trip.startsAt),
          endsAt: toDateInputValue(trip.endsAt),
          locationName: trip.locationName ?? "",
          mapUrl: trip.mapUrl ?? "",
        }}
      />
      <DeleteTripForm tripId={tripId} />
    </main>
  );
}
