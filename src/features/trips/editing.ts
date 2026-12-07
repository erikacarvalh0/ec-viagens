"use server";

import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { ExpectedError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { tripThemeData } from "./theme-persistence";
import { withTripSlug } from "./slug";
import { tripDraftSchema, tripDraftToData, type TripDraft } from "./trip";
import { tripLocationError } from "./trip-location";

const NOT_ADMIN = "Apenas administradoras podem editar esta viagem.";

/** Saves the trip; `slug` is the trip's address afterwards, which follows the name. */
export async function saveTripChanges(
  tripId: string,
  draft: TripDraft,
): Promise<ActionState & { slug?: string }> {
  const parsed = tripDraftSchema.safeParse(draft);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }
  const location = tripLocationError(parsed.data);
  if (location) return { error: location };
  let slug: string;
  try {
    const actor = await requireTripAdmin(tripId);
    const renamed = actor.trip.name !== parsed.data.name;
    // The membership filter re-checks admin rights in the same statement.
    const theme = tripThemeData(parsed.data.themeColor, actor.trip.themeColor);
    const save = (data: Prisma.TripUpdateManyMutationInput) => prisma.trip.updateMany({
      where: { id: tripId, memberships: { some: { userId: actor.userId, role: "ADMIN" } } },
      data: { ...tripDraftToData(parsed.data), ...theme, ...data },
    });
    let updated: Prisma.BatchPayload;
    if (renamed) {
      [updated, slug] = await withTripSlug(parsed.data.name, tripId, async (next) => [await save({ slug: next }), next] as const);
    } else {
      [updated, slug] = [await save({}), actor.trip.slug];
    }
    if (updated.count === 0) return { error: NOT_ADMIN };
  } catch (error) {
    logUnexpectedError("trips.saveTripChanges", error);
    return { error: error instanceof ExpectedError ? NOT_ADMIN : "Não foi possível atualizar a viagem. Tente novamente." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/trips/[tripSlug]/overview", "page");
  return { error: "", success: true, slug };
}
