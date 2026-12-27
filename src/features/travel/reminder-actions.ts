"use server";

import { transportInformed } from "@/features/dashboard/summary";
import { requireTripAdmin } from "@/features/members/permissions";
import { emailConfigured, sendEmail } from "@/features/notifications/email";
import { tripPath } from "@/features/trips/path";
import { appUrl } from "@/lib/app-url";
import { brazilDate } from "@/lib/dates";
import { ExpectedError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { transportReminderEmail } from "./transport-reminder";

export type TransportReminderResult = { error: string; sent?: number };

/**
 * An admin asks everyone else who has not informed their transport to do it:
 * one e-mail each, at most once a day per person (the idempotency key).
 */
export async function sendTransportReminders(tripId: string): Promise<TransportReminderResult> {
  let admin;
  try {
    admin = await requireTripAdmin(tripId);
  } catch (error) {
    if (error instanceof ExpectedError) return { error: "Apenas administradoras podem enviar lembretes." };
    throw error;
  }
  if (admin.trip.archivedAt) return { error: "A viagem está arquivada." };
  if (!emailConfigured()) return { error: "O envio de e-mails não está configurado." };

  const members = await prisma.tripMember.findMany({
    where: { tripId, id: { not: admin.id } },
    select: { id: true, travel: { select: { transportMode: true } }, user: { select: { name: true, email: true } } },
  });
  const pending = members.filter((member) => !transportInformed(member.travel));
  if (!pending.length) return { error: "Todo o grupo já informou o deslocamento." };

  const url = appUrl(tripPath(admin.trip.slug, "travel")) ?? undefined;
  const day = brazilDate(new Date());
  let sent = 0;
  for (const member of pending) {
    try {
      const message = transportReminderEmail({ name: member.user.name.split(" ")[0], tripName: admin.trip.name, url });
      await sendEmail({ to: member.user.email, ...message }, `transport-reminder:${tripId}:${member.id}:${day}`);
      sent += 1;
    } catch (error) {
      logUnexpectedError("travel.sendTransportReminders", error);
    }
  }

  if (sent === 0) return { error: "Não foi possível enviar os lembretes. Tente novamente." };
  if (sent < pending.length) return { error: `Lembrete enviado para ${sent} de ${pending.length} pessoas. Tente novamente mais tarde para as outras.`, sent };
  return { error: "", sent };
}
