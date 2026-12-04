"use server";

import { revalidatePath } from "next/cache";

import { logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

export async function updateReminderConsent(consent: boolean) {
  if (typeof consent !== "boolean") {
    return { error: "Escolha uma opção válida." };
  }

  try {
    const userId = await requireUserId();
    await prisma.user.update({
      where: { id: userId },
      data: { paymentReminderConsentAt: consent ? new Date() : null },
    });
    if (!consent) {
      // Reminders already being sent are not touched: the dispatcher checks consent again first.
      const charges = await prisma.charge.findMany({
        where: { member: { userId } },
        select: { id: true },
      });
      if (charges.length) {
        await prisma.notification.updateMany({
          where: {
            kind: "PAYMENT_REMINDER",
            status: "PENDING",
            referenceId: { in: charges.map((charge) => charge.id) },
          },
          data: { status: "CANCELLED" },
        });
      }
    }
    revalidatePath("/settings/notifications");
    revalidatePath("/settings/profile");
    return { error: "", success: true };
  } catch (error) {
    logUnexpectedError("notifications.updateReminderConsent", error);
    return { error: "Não foi possível atualizar sua preferência." };
  }
}
