import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { loadOverview } from "@/features/dashboard/summary";
import { prisma } from "@/lib/prisma";

describe.skipIf(process.env.RUN_POSTGRES_INTEGRATION !== "1")("the overview of each role", () => {
  const suffix = randomUUID();
  const today = "2026-12-01";
  const now = new Date("2026-12-01T15:00:00Z");
  const users: Record<string, string> = {};
  let tripId = "";
  let otherTripId = "";

  beforeAll(async () => {
    for (const name of ["admin", "participant", "responsible", "vanFan"]) {
      const user = await prisma.user.create({
        data: { name, email: `${name}-${suffix}@example.test`, googleSubject: `google-${name}-${suffix}` },
      });
      users[name] = user.id;
    }
    const trip = await prisma.trip.create({
      data: { name: "Overview integration", slug: `overview-${suffix}`, locationName: "Ibiúna, SP", startsAt: new Date("2027-01-22T12:00:00Z") },
    });
    tripId = trip.id;
    const admin = await prisma.tripMember.create({ data: { tripId, userId: users.admin, role: "ADMIN" } });
    const participant = await prisma.tripMember.create({ data: { tripId, userId: users.participant } });
    const responsible = await prisma.tripMember.create({
      data: {
        tripId, userId: users.responsible,
        titles: { create: { title: "VAN_COORDINATOR", description: "Organizar a van da ida" } },
        travel: { create: { transportMode: "Van", interestedVan: true } },
      },
    });
    await prisma.tripMember.create({ data: { tripId, userId: users.vanFan, travel: { create: { interestedVan: true } } } });

    await prisma.invitation.createMany({ data: [
      { tripId, tokenHash: `pending-${suffix}`, expiresAt: new Date("2026-12-05T00:00:00Z") },
      { tripId, tokenHash: `expired-${suffix}`, expiresAt: new Date("2026-11-01T00:00:00Z") },
    ] });

    const plan = await prisma.paymentPlan.create({ data: { tripId, name: "Hospedagem", amountCents: 24000 } });
    const charge = (memberId: string, status: "PENDING" | "PAID" | "CANCELLED") => ({
      paymentPlanId: plan.id, memberId, amountCents: 24000, status, dueAt: new Date("2026-12-05T12:00:00Z"), reminderDay: 5,
    });
    await prisma.charge.createMany({ data: [
      charge(participant.id, "PENDING"),
      charge(responsible.id, "PAID"),
      charge(admin.id, "CANCELLED"),
    ] });

    // Another trip the participant administers, later: it is not featured.
    const other = await prisma.trip.create({
      data: { name: "Overview later", slug: `overview-later-${suffix}`, startsAt: new Date("2027-03-01T12:00:00Z"),
        memberships: { create: { userId: users.participant, role: "ADMIN" } } },
    });
    otherTripId = other.id;
  });

  afterAll(async () => {
    await prisma.paymentPlan.deleteMany({ where: { tripId } });
    await prisma.trip.deleteMany({ where: { id: { in: [tripId, otherTripId] } } });
    await prisma.user.deleteMany({ where: { id: { in: Object.values(users) } } });
  });

  it("gives the admin the trip's group and finances, from the report's calculations", async () => {
    const overview = await loadOverview(users.admin, today, now);
    expect(overview.kind).toBe("admin");
    if (overview.kind === "empty") throw new Error("unreachable");
    expect(overview.featured.id).toBe(tripId);
    expect(overview.admin).toEqual({
      memberCount: 4,
      pendingInvitations: 1,
      // The admin, the participant and the van fan have no transport mode.
      missingTransport: 3,
      // The cancelled charge is outside the expected amount.
      expectedCents: 48000,
      paidCents: 24000,
      outstandingCents: 24000,
      overdueCents: 0,
      openCharges: 1,
    });
    expect(overview.openCharges).toEqual([]);
  });

  it("shows a participant only their own charges and the trips awaiting their transport, by the featured trip's role", async () => {
    const overview = await loadOverview(users.participant, today, now);
    if (overview.kind === "empty") throw new Error("unreachable");
    // Featured is the next trip, where they participate, though they administer a later one.
    expect(overview.kind).toBe("participant");
    expect(overview.featured.id).toBe(tripId);
    expect(overview.admin).toBeNull();
    expect(overview.trips.map((trip) => trip.id)).toEqual([tripId, otherTripId]);
    expect(overview.openCharges).toEqual([expect.objectContaining({
      tripName: "Overview integration", planName: "Hospedagem", outstandingCents: 24000, dueAt: "2026-12-05", status: "PENDING",
    })]);
    expect(overview.awaitingTransport.map((trip) => trip.id)).toEqual([tripId, otherTripId]);
  });

  it("gives the van coordinator the van interest only while the travel page shows them that group", async () => {
    const overview = await loadOverview(users.responsible, today, now);
    if (overview.kind === "empty") throw new Error("unreachable");
    expect(overview.kind).toBe("responsible");
    expect(overview.responsibility).toEqual({ title: "VAN_COORDINATOR", description: "Organizar a van da ida", vanInterest: 2 });
    expect(overview.openCharges).toEqual([]);
    expect(overview.awaitingTransport).toEqual([]);

    await prisma.travelInfo.updateMany({ where: { member: { userId: users.responsible } }, data: { interestedVan: false } });
    const restricted = await loadOverview(users.responsible, today, now);
    if (restricted.kind === "empty") throw new Error("unreachable");
    expect(restricted.responsibility?.vanInterest).toBeNull();
  });

  it("is empty without active trips", async () => {
    const lonely = await prisma.user.create({
      data: { name: "lonely", email: `lonely-${suffix}@example.test`, googleSubject: `google-lonely-${suffix}` },
    });
    try {
      expect(await loadOverview(lonely.id, today, now)).toEqual({ kind: "empty" });
    } finally {
      await prisma.user.delete({ where: { id: lonely.id } });
    }
  });
});
