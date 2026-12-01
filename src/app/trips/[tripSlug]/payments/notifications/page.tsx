
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/design-system";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { cancelledReminderReason } from "@/features/notifications/cancelled-reason";
import { ReviewButton } from "@/features/notifications/ReviewButton";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ tripSlug: string }> };

const labels: Record<string, string> = {
  PENDING: "Agendado",
  PROCESSING: "Em envio",
  SENT: "Enviado",
  DELIVERED: "Entregue",
  READ: "Lido",
  CANCELLED: "Cancelado",
  REVIEW_REQUIRED: "Requer revisão",
  REVIEWED: "Revisado",
};

export default async function TripNotificationsPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug, { adminOnly: true });
  const tripId = membership.trip.id;

  const charges = await prisma.charge.findMany({
    where: { plan: { tripId } },
    select: {
      id: true,
      status: true,
      remindersStoppedAt: true,
      member: { select: { user: { select: { name: true, paymentReminderConsentAt: true } } } },
    },
  });
  const chargesById = new Map(charges.map((charge) => [charge.id, charge]));

  const notifications = charges.length
    ? await prisma.notification.findMany({
        where: {
          kind: "PAYMENT_REMINDER",
          referenceId: { in: charges.map((charge) => charge.id) },
        },
        orderBy: { scheduledFor: "desc" },
        take: 100,
      })
    : [];

  return (
    <main className="members-page">
      <PageHeader backHref={`/trips/${tripSlug}/payments`} backLabel="Voltar aos pagamentos" eyebrow="E-MAIL" title={`Lembretes de ${membership.trip.name}`} />
      <p>
        Acompanhamento dos últimos 100 lembretes. “Enviado” significa que o
        Resend aceitou o e-mail; se ele não chegou, confira no painel do Resend.
      </p>

      <section className="payment-plans">
        {notifications.map((notification) => {
          const charge = chargesById.get(notification.referenceId);
          const reason = charge && notification.status === "CANCELLED"
            ? cancelledReminderReason({
              status: charge.status,
              remindersStoppedAt: charge.remindersStoppedAt,
              consented: Boolean(charge.member.user.paymentReminderConsentAt),
            })
            : null;
          return (
            <Card key={notification.id} padding="lg">
              <h2>{charge?.member.user.name ?? "Participante"}</h2>
              <p>Status: {labels[notification.status] ?? notification.status}</p>
              {reason && <p>Motivo: {reason}</p>}
              <p>
                Agendado para: {notification.scheduledFor.toLocaleString("pt-BR", {
                  timeZone: "America/Sao_Paulo",
                })}
              </p>
              {notification.sentAt && (
                <p>
                  Enviado em: {notification.sentAt.toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </p>
              )}
              {notification.status === "REVIEW_REQUIRED" && (
                <>
                  <p>Confira no painel do Resend se o e-mail saiu antes de concluir a revisão.</p>
                  <ReviewButton tripId={tripId} notificationId={notification.id} />
                </>
              )}
            </Card>
          );
        })}
        {!notifications.length && (
          <Card padding="md">
            <p>Nenhum lembrete encontrado para esta viagem.</p>
          </Card>
        )}
      </section>
    </main>
  );
}
