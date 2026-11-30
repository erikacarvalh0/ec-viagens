"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

import { tripDraftSchema, tripDraftToData, type TripDraft } from "./trip";

export async function createTrip(draft: TripDraft) {
  const userId = await requireUserId();
  const validated = tripDraftSchema.parse(draft);

  const trip = await prisma.trip.create({
    data: {
      ...tripDraftToData(validated),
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
