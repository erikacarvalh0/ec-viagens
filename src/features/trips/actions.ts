"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

import { tripDraftSchema, type TripDraft } from "./trip";

export async function createTrip(draft: TripDraft) {
  const userId = await requireUserId();
  const validated = tripDraftSchema.parse(draft);

  const trip = await prisma.trip.create({
    data: {
      name: validated.name,
      startsAt: validated.startsAt
        ? new Date(`${validated.startsAt}T12:00:00Z`)
        : null,
      endsAt: validated.endsAt
        ? new Date(`${validated.endsAt}T12:00:00Z`)
        : null,
      locationName: validated.locationName || null,
      mapUrl: validated.mapUrl || null,
      memberships: {
        create: {
          userId,
          role: "ADMIN",
        },
      },
    },
    select: { id: true },
  });

  revalidatePath("/dashboard");

  return trip.id;
}
