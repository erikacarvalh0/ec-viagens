"use server";

import { revalidatePath } from "next/cache";

import { requireTripAdmin } from "@/features/members/permissions";
import { logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export async function resolveNotificationReview(
  tripId: string,
  notificationId: string,
) {
  try {
    await requireTripAdmin(tripId);
    const chargeIds = (await prisma.charge.findMany({
      where: { plan: { tripId } },
      select: { id: true },
    })).map((charge) => charge.id);
    const notification = await prisma.notification.findFirst({
      where: {
        id: notificationId,
        kind: "PAYMENT_REMINDER",
        referenceId: { in: chargeIds },
      },
    });

    if (!notification || notification.status !== "REVIEW_REQUIRED") {
      return { error: "Lembrete indisponível para revisão." };
    }

    const result = await prisma.notification.updateMany({
      where: {
        id: notification.id,
        kind: "PAYMENT_REMINDER",
        referenceId: { in: chargeIds },
        status: "REVIEW_REQUIRED",
      },
      data: { status: "REVIEWED" },
    });
    if (result.count !== 1) {
      return { error: "O status do lembrete foi alterado. Atualize a página." };
    }

    revalidatePath("/trips/[tripSlug]/payments/notifications", "page");
    return { error: "", success: true };
  } catch (error) {
    logUnexpectedError("notifications.resolveNotificationReview", error);
    return { error: "Não foi possível concluir a revisão." };
  }
}
