"use server";

import { revalidatePath } from "next/cache";

import { requireTripAdmin } from "@/features/members/permissions";
import { prisma } from "@/lib/prisma";

import { tripDraftSchema, tripDraftToData, type TripDraft } from "./trip";

export async function saveTripChanges(tripId: string, draft: TripDraft) {
  const actor = await requireTripAdmin(tripId);
  const validated = tripDraftSchema.parse(draft);
  const updated = await prisma.trip.updateMany({
    where: { id: tripId, memberships: { some: { userId: actor.userId, role: "ADMIN" } } },
    data: tripDraftToData(validated),
  });
  if (updated.count === 0) throw new Error("Trip not found.");
  revalidatePath("/dashboard");
  revalidatePath(`/trips/${tripId}/overview`);
  return { success: true };
}
