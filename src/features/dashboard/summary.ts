import type { ChargeStatus, TripTitle } from "@prisma/client";

import { buildFinancialReport } from "@/features/payments/report";
import { chargeProgress } from "@/features/payments/status";
import { filterTripsByArchive } from "@/features/trips/history";
import { memberTrips } from "@/features/trips/member-trips";
import { sortTrips } from "@/features/trips/sort";
import { nextTripId, type TripSummary } from "@/features/trips/trip-card";
import { prisma } from "@/lib/prisma";

/** One of the user's own charges with something left to pay. */
export type OpenCharge = {
  id: string;
  tripName: string;
  tripSlug: string;
  planName: string;
  /** What is left to pay, after any paid installments. */
  outstandingCents: number;
  /** When the next unpaid part is due (YYYY-MM-DD). */
  dueAt: string;
  status: Extract<ChargeStatus, "PENDING" | "OVERDUE">;
};

export type AdminSummary = {
  memberCount: number;
  pendingInvitations: number;
  /** Members who haven't said how they travel (no transport mode), as in the admins' travel summary. */
  missingTransport: number;
  expectedCents: number;
  paidCents: number;
  outstandingCents: number;
  overdueCents: number;
  openCharges: number;
};

export type Responsibility = {
  title: TripTitle;
  description: string | null;
  /** People interested in a van, when the travel page shows that group to the user; null otherwise. */
  vanInterest: number | null;
};

export type Overview =
  | { kind: "empty" }
  | {
      kind: "admin" | "participant" | "responsible";
      /** The trip the overview is about: the next trip, or the first active one. */
      featured: TripSummary;
      /** Active trips, the featured first, then by departure date. */
      trips: TripSummary[];
      openCharges: OpenCharge[];
      /** Active trips where the user hasn't said how they travel. */
      awaitingTransport: TripSummary[];
      admin: AdminSummary | null;
      responsibility: Responsibility | null;
    };

/** A transport mode is what the admins' travel summary reads as "informed". */
export function transportInformed(travel: { transportMode: string | null } | null): boolean {
  return Boolean(travel?.transportMode);
}

type ChargeRow = {
  id: string;
  amountCents: number;
  status: ChargeStatus;
  dueAt: Date;
  installments: Array<{ amountCents: number; status: ChargeStatus; dueAt: Date }>;
  plan: { name: string };
};

/** The open part of a charge, or null when nothing is left to pay. */
export function openCharge(charge: ChargeRow, trip: { name: string; slug: string }, now = new Date()): OpenCharge | null {
  const { status, paidCents } = chargeProgress(charge, now);
  if (status !== "PENDING" && status !== "OVERDUE") return null;
  const nextDue = charge.installments
    .filter((installment) => installment.status !== "PAID")
    .map((installment) => installment.dueAt)
    .sort((a, b) => a.getTime() - b.getTime())[0] ?? charge.dueAt;
  return {
    id: charge.id,
    tripName: trip.name,
    tripSlug: trip.slug,
    planName: charge.plan.name,
    outstandingCents: charge.amountCents - paidCents,
    dueAt: nextDue.toISOString().slice(0, 10),
    status,
  };
}

/**
 * A trip's group and finances for its admins: pending invitations, members
 * without a transport mode and the financial report's totals. Callers must
 * have checked the user administers the trip.
 */
export async function loadAdminSummary(tripId: string, memberCount: number, now = new Date()): Promise<AdminSummary> {
  const [pendingInvitations, missingTransport, charges] = await Promise.all([
    prisma.invitation.count({ where: { tripId, status: "PENDING", expiresAt: { gt: now } } }),
    prisma.tripMember.count({
      where: { tripId, OR: [{ travel: null }, { travel: { transportMode: null } }, { travel: { transportMode: "" } }] },
    }),
    prisma.charge.findMany({
      where: { plan: { tripId } },
      select: { id: true, memberId: true, amountCents: true, status: true, dueAt: true, installments: { select: { amountCents: true, status: true } } },
    }),
  ]);
  const progress = charges.map((charge) => ({ charge, ...chargeProgress(charge, now) }));
  const report = buildFinancialReport(progress.map(({ charge, status, paidCents }) => ({
    id: charge.id, memberId: charge.memberId, amountCents: charge.amountCents, status, paidCents,
  })));
  return {
    memberCount,
    pendingInvitations,
    missingTransport,
    expectedCents: report.expectedCents,
    paidCents: report.paidCents,
    outstandingCents: report.outstandingCents,
    overdueCents: report.overdueCents,
    openCharges: progress.filter(({ status }) => status === "PENDING" || status === "OVERDUE").length,
  };
}

/**
 * What the overview shows the user (layouts 01–03). Its version follows the
 * role held in the featured trip, the next one: admin, responsible (a member
 * with a title) or participant. Amounts come from the same calculations as
 * the trip's payments and financial report; nothing here widens access.
 */
export async function loadOverview(userId: string, today: string, now = new Date()): Promise<Overview> {
  const active = sortTrips(filterTripsByArchive(await memberTrips(userId), false), "date-asc");
  if (active.length === 0) return { kind: "empty" };
  const featured = active.find((trip) => trip.id === nextTripId(active, today)) ?? active[0];
  const trips = [featured, ...active.filter((trip) => trip !== featured)];

  const memberships = await prisma.tripMember.findMany({
    where: { userId, tripId: { in: active.map((trip) => trip.id) } },
    select: {
      id: true,
      tripId: true,
      travel: { select: { transportMode: true, interestedVan: true } },
      // Postgres sorts enums as declared: van coordination first.
      titles: { select: { title: true, description: true }, orderBy: { title: "asc" } },
      charges: {
        select: {
          id: true, amountCents: true, status: true, dueAt: true,
          installments: { select: { amountCents: true, status: true, dueAt: true } },
          plan: { select: { name: true } },
        },
      },
    },
  });
  const byTrip = new Map(memberships.map((membership) => [membership.tripId, membership]));
  const tripOf = new Map(active.map((trip) => [trip.id, trip]));

  const openCharges = memberships
    .flatMap((membership) => membership.charges.map((charge) => openCharge(charge, tripOf.get(membership.tripId)!, now)))
    .filter((charge): charge is OpenCharge => charge !== null)
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const awaitingTransport = trips.filter((trip) => !transportInformed(byTrip.get(trip.id)?.travel ?? null));
  const kind = featured.role;

  const admin = kind === "admin" ? await loadAdminSummary(featured.id, featured.memberCount, now) : null;

  let responsibility: Responsibility | null = null;
  if (kind === "responsible") {
    const own = byTrip.get(featured.id);
    const title = own?.titles[0];
    if (title) {
      // The van group shows to those interested in a van (a title grants no access), as on the travel page.
      const seesVanGroup = Boolean(own.travel?.interestedVan);
      responsibility = {
        title: title.title,
        description: title.description,
        vanInterest: title.title === "VAN_COORDINATOR" && seesVanGroup
          ? await prisma.tripMember.count({ where: { tripId: featured.id, travel: { interestedVan: true } } })
          : null,
      };
    }
  }

  return { kind, featured, trips, openCharges, awaitingTransport, admin, responsibility };
}
