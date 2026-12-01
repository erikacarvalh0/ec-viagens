"use server";

import { revalidatePath } from "next/cache";

import { requireTripMember } from "@/features/members/permissions";
import { locationError } from "@/features/profile/locations";
import type { ActionState } from "@/lib/action-state";
import { calendarDateToUtcNoon } from "@/lib/dates";
import { ExpectedError, isPrismaError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { adminTravelDetailsSchema, travelDetailsSchema } from "./schema";

const checkboxKeys = [
  "needsRide",
  "interestedVan",
  "shareUber",
  "offersRide",
  "rideOutbound",
  "rideReturn",
] as const;

export async function saveTravelDetails(
  tripId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let membership: Awaited<ReturnType<typeof requireTripMember>>;

  try {
    membership = await requireTripMember(tripId);
  } catch (error) {
    logUnexpectedError("travel.saveTravelDetails", error);
    return { error: "Você não participa desta viagem." };
  }

  const values: Record<string, string | boolean> = Object.fromEntries(
    [
      "city", "state", "whatsapp", "outboundAt", "outboundPeriod",
      "outboundOrigin", "returnAt", "returnPeriod", "returnOrigin",
      "transportMode",
    ].map((key) => [key, String(formData.get(key) ?? "")]),
  );

  for (const key of checkboxKeys) {
    values[key] = formData.has(key);
  }

  const schema = membership.role === "ADMIN"
    ? adminTravelDetailsSchema
    : travelDetailsSchema;
  const result = schema.safeParse(values);

  if (!result.success) {
    return { error: result.error.issues[0]?.message ?? "Verifique os dados." };
  }

  const { city, state, whatsapp, ...travel } = result.data;
  const location = locationError(state, city);
  if (location) return { error: location };

  try {
    await prisma.$transaction(async (transaction) => {
      // Membership can be revoked after the initial form authorization.
      // Recheck inside the write transaction before changing user or travel data.
      const activeMembership = await transaction.tripMember.findFirst({
        where: { id: membership.id, tripId, userId: membership.userId },
        select: { id: true },
      });
      if (!activeMembership) {
        throw new ExpectedError("Trip membership no longer active.");
      }

      await transaction.user.update({
        where: { id: membership.userId },
        data: {
          city: city || null,
          state: state || null,
          whatsapp: whatsapp || null,
        },
      });

      const data = {
        outboundAt: travel.outboundAt ? calendarDateToUtcNoon(travel.outboundAt) : null,
        outboundPeriod: travel.outboundPeriod || null,
        outboundOrigin: travel.outboundOrigin || null,
        returnAt: travel.returnAt ? calendarDateToUtcNoon(travel.returnAt) : null,
        returnPeriod: travel.returnPeriod || null,
        returnOrigin: travel.returnOrigin || null,
        transportMode: travel.transportMode || null,
        needsRide: travel.needsRide,
        interestedVan: travel.interestedVan,
        shareUber: travel.shareUber,
        offersRide: travel.offersRide,
        rideOutbound: travel.offersRide && travel.rideOutbound,
        rideReturn: travel.offersRide && travel.rideReturn,
      };

      await transaction.travelInfo.upsert({
        where: { memberId: membership.id },
        create: { memberId: membership.id, ...data },
        update: data,
      });
    });
  } catch (error) {
    if (!isPrismaError(error, "P2002")) logUnexpectedError("travel.saveTravelDetails", error);
    return { error: "Não foi possível salvar. Confira se o WhatsApp já está cadastrado." };
  }

  revalidatePath("/trips/[tripSlug]/travel", "page");
  revalidatePath("/trips/[tripSlug]/members", "page");

  return { error: "", success: true };
}
