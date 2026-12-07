"use server";

import { revalidatePath } from "next/cache";

import type { ActionState } from "@/lib/action-state";
import { logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

const NOT_FOUND = "Cobrança não encontrada.";

/** The participant picks the day of the month of their reminder. */
export async function setChargeReminderDay(chargeId: string, day: number): Promise<ActionState> {
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    return { error: "Escolha um dia entre 1 e 31." };
  }
  const userId = await requireUserId();

  try {
    // Only the participant the charge belongs to.
    const updated = await prisma.charge.updateMany({
      where: { id: chargeId, member: { userId } },
      data: { reminderDay: day },
    });
    if (updated.count !== 1) return { error: NOT_FOUND };
  } catch (error) {
    logUnexpectedError("notifications.setChargeReminderDay", error);
    return { error: "Não foi possível mudar o dia do lembrete." };
  }

  revalidatePath("/trips/[tripSlug]/payments", "page");
  return { error: "", success: true };
}

/** The participant stops (or resumes) the monthly reminders of their charge. */
export async function setChargeRemindersStopped(chargeId: string, stopped: boolean): Promise<ActionState> {
  if (typeof stopped !== "boolean") {
    return { error: "Escolha uma opção válida." };
  }
  const userId = await requireUserId();

  try {
    const updated = await prisma.charge.updateMany({
      where: { id: chargeId, member: { userId } },
      data: { remindersStoppedAt: stopped ? new Date() : null },
    });
    if (updated.count !== 1) return { error: NOT_FOUND };
    if (stopped) {
      // Includes a reminder an admin scheduled: stopping means no more messages.
      await prisma.notification.updateMany({
        where: { kind: "PAYMENT_REMINDER", referenceId: chargeId, status: "PENDING" },
        data: { status: "CANCELLED" },
      });
    }
  } catch (error) {
    logUnexpectedError("notifications.setChargeRemindersStopped", error);
    return { error: "Não foi possível atualizar os lembretes." };
  }

  revalidatePath("/trips/[tripSlug]/payments", "page");
  return { error: "", success: true };
}
