"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { ExpectedError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const NOT_ADMIN = "Apenas administradoras podem excluir esta viagem.";

export async function deleteEmptyTrip(tripId: string, confirmation: string): Promise<ActionState> {
  try {
    const actor = await requireTripAdmin(tripId);
    if (confirmation !== "EXCLUIR") {
      return { error: "Confirmação inválida. Digite EXCLUIR." };
    }

    // Returns a user message when a rule blocks the deletion, or "" once deleted.
    const refusal = await prisma.$transaction(async (tx) => {
      const permitted = await tx.tripMember.findFirst({
        where: { id: actor.id, tripId, role: "ADMIN" },
        select: { id: true },
      });
      if (!permitted) return NOT_ADMIN;
      const [photoCount, chargeCount] = await Promise.all([
        tx.photo.count({ where: { tripId } }),
        tx.charge.count({ where: { plan: { tripId } } }),
      ]);
      if (photoCount > 0) return "Remova as fotos antes de excluir a viagem.";
      if (chargeCount > 0) {
        return "Não é possível excluir uma viagem com cobranças. Preserve o histórico financeiro.";
      }
      const deleted = await tx.trip.deleteMany({ where: { id: tripId } });
      return deleted.count === 0 ? "Viagem não encontrada." : "";
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (refusal) return { error: refusal };
  } catch (error) {
    logUnexpectedError("trips.deleteEmptyTrip", error);
    return { error: error instanceof ExpectedError ? NOT_ADMIN : "Não foi possível excluir a viagem. Tente novamente." };
  }

  revalidatePath("/dashboard");
  return { error: "", success: true };
}
