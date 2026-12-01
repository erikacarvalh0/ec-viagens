import { ArrowRight, CalendarDays, MapPin, Users } from "lucide-react";
import Link from "next/link";

import { PageHeading } from "@/components/PageHeading";
import { Badge, Card, Notice } from "@/design-system";
import { shellRole, type ShellRole } from "@/features/shell/context";
import { toDateInputValue } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

import { formatTripDates } from "./trip";

const ROLE_LABEL: Record<ShellRole, string> = {
  admin: "Administradora",
  participant: "Participante",
  responsible: "Responsável",
};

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
 * trip: the user's active trips, each leading to that area of the trip.
 */
export async function TripPicker({ userId, title, description, page, action, supporting, notice }: TripPickerProps) {
  const memberships = await prisma.tripMember.findMany({
    where: { userId, trip: { archivedAt: null } },
    select: {
      role: true,
      _count: { select: { titles: true } },
      trip: {
        select: {
          id: true, slug: true, name: true, startsAt: true, endsAt: true, locationName: true,
          _count: { select: { memberships: true } },
        },
      },
    },
    orderBy: [{ trip: { startsAt: { sort: "asc", nulls: "last" } } }, { trip: { createdAt: "desc" } }],
  });

  return (
    <main className="trip-picker">
      <PageHeading title={title} description={description} />
      {memberships.length === 0 ? (
        <Card padding="lg">
          <p>Você não tem viagens ativas no momento.</p>
          <p><Link href="/trips">Ver suas viagens</Link></p>
        </Card>
      ) : (
        <ul className="trip-picker__list">
          {memberships.map(({ role, _count, trip }) => {
            const admin = role === "ADMIN";
            const people = trip._count.memberships;
            return (
              <li key={trip.id}>
                <Card padding="lg" className="trip-picker__card">
                  <Badge>{ROLE_LABEL[shellRole({ role, responsible: _count.titles > 0 })]}</Badge>
                  <h2>{trip.name}</h2>
                  <p className="trip-picker__facts">
                    <span><MapPin aria-hidden="true" size={16} strokeWidth={1.7} />{trip.locationName || "Local a definir"}</span>
                    <span>
                      <CalendarDays aria-hidden="true" size={16} strokeWidth={1.7} />
                      {formatTripDates({ startsAt: toDateInputValue(trip.startsAt), endsAt: toDateInputValue(trip.endsAt) })}
                    </span>
                  </p>
                  <p className="trip-picker__facts">
                    <span><Users aria-hidden="true" size={16} strokeWidth={1.7} />{people} {people === 1 ? "participante" : "participantes"}</span>
                  </p>
                  <div className="trip-picker__footer">
                    <span>{supporting(admin)}</span>
                    <Link href={`/trips/${encodeURIComponent(trip.slug)}/${page}`} aria-label={`${action(admin)}: ${trip.name}`}>
                      {action(admin)} <ArrowRight aria-hidden="true" size={16} strokeWidth={1.7} />
                    </Link>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      {notice && <Notice title={notice.title}><p>{notice.text}</p></Notice>}
    </main>
  );
}
