import { PageHeading } from "@/components/PageHeading";
import { EmptyState, LinkButton, Notice, TripCard } from "@/design-system";
import { brazilDate } from "@/lib/dates";

import { filterTripsByArchive } from "./history";
import { memberTrips } from "./member-trips";
import { tripPath } from "./path";
import { sortTrips } from "./sort";
import { nextTripId, tripCardProps } from "./trip-card";

export type TripPickerProps = {
  userId: string;
  title: string;
  description: string;
  /** The trip page each card opens, after `/trips/<slug>/`. */
  page: string;
  /** Card action and supporting text, by whether the user administers the trip. */
  action: (admin: boolean) => string;
  supporting: (admin: boolean) => string;
  notice?: { title: string; text: string };
};

/**
 * The menu's Participantes, Pagamentos, Transporte and Galeria outside a
 * trip (layouts 11, 16, 19): the user's active trips, each leading to that
 * area of the trip.
 */
export async function TripPicker({ userId, title, description, page, action, supporting, notice }: TripPickerProps) {
  const today = brazilDate(new Date());
  const trips = sortTrips(filterTripsByArchive(await memberTrips(userId), false), "date-asc");
  const next = nextTripId(trips, today);

  return (
    <main className="trip-picker">
      <PageHeading title={title} description={description} />
      {trips.length === 0 ? (
        <EmptyState
          title="Você não tem viagens ativas no momento."
          description="As viagens arquivadas ficam no histórico."
          action={<LinkButton variant="secondary" href="/trips">Ver suas viagens</LinkButton>}
        />
      ) : (
        <ul className="trip-list">
          {trips.map((trip) => {
            const admin = trip.role === "admin";
            return (
              <li key={trip.id}>
                <TripCard
                  {...tripCardProps(trip, { next: trip.id === next, today })}
                  supporting={supporting(admin)}
                  actionLabel={action(admin)}
                  href={tripPath(trip.slug, page)}
                />
              </li>
            );
          })}
        </ul>
      )}
      {notice && <Notice title={notice.title}><p>{notice.text}</p></Notice>}
    </main>
  );
}
