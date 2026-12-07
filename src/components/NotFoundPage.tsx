import { EmptyState, LinkButton, TripCard } from "@/design-system";
import { PageHeading } from "@/components/PageHeading";
import { NewTripButton } from "@/features/trips/NewTripButton";
import { filterTripsByArchive } from "@/features/trips/history";
import { memberTrips } from "@/features/trips/member-trips";
import { sortTripsByPriority } from "@/features/trips/sort";
import { nextTripId, tripCardProps } from "@/features/trips/trip-card";
import { auth } from "@/lib/auth";
import { brazilDate } from "@/lib/dates";

/**
 * Shown for an unknown address and for trips or pages the person cannot
 * open (e.g. a renamed trip, one they are not part of, or an admin page).
 * It shows only the person's own active trips, as cards like the overview,
 * so it reveals nothing about the address asked for. Without trips, it
 * offers to create one.
 * `standalone` pages are outside the signed-in layout and set their own margins.
 */
export async function NotFoundPage({ standalone = false }: { standalone?: boolean }) {
  const session = await auth();
  const userId = session?.user?.id;
  const today = brazilDate(new Date());
  const all = userId ? await memberTrips(userId) : [];
  const trips = sortTripsByPriority(filterTripsByArchive(all, false), today);
  const archived = all.length - trips.length;
  const next = nextTripId(trips, today);

  return (
    <main className={standalone ? "members-page standalone-page not-found" : "members-page not-found"}>
      <PageHeading title="Não encontramos esta página" description="O endereço pode ter mudado ou você não tem acesso no momento." />
      {!userId ? (
        <LinkButton href="/login">Entrar</LinkButton>
      ) : trips.length > 0 ? (
        <section aria-labelledby="your-trips-heading">
          <h2 id="your-trips-heading" className="not-found__title">Suas viagens</h2>
          <ul className="trip-list">
            {trips.map((trip) => (
              <li key={trip.id}>
                <TripCard {...tripCardProps(trip, { next: trip.id === next, today })} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState
          title="Você ainda não tem viagens ativas."
          description={archived > 0 ? "As viagens arquivadas ficam no histórico." : "Crie uma viagem e convide o grupo."}
          action={(
            <div className="not-found__actions">
              <NewTripButton />
              {archived > 0 && <LinkButton variant="secondary" href="/history">Ver histórico</LinkButton>}
            </div>
          )}
        />
      )}
    </main>
  );
}
