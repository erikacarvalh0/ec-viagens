"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

import { tripThemeData } from "./theme-persistence";
import { withTripSlug } from "./slug";
import { tripDraftSchema, tripDraftToData, type TripDraft } from "./trip";
import { tripLocationError } from "./trip-location";

export async function createTrip(draft: TripDraft) {
  const userId = await requireUserId();
  const validated = tripDraftSchema.parse(draft);
  // A city typed outside the state's list: the form shows why.
  const location = tripLocationError(validated);
  if (location) return { error: location };

  const trip = await withTripSlug(validated.name, undefined, (slug) => prisma.trip.create({
    data: {
      ...tripDraftToData(validated),
      ...tripThemeData(validated.themeColor),
      slug,
      memberships: {
        create: {
          userId,
          role: "ADMIN",
        },
      },
    },
    select: { id: true, slug: true },
  }));

  revalidatePath("/dashboard");

  return trip;
}
