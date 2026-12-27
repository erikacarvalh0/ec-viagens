
import { PageHeading } from "@/components/PageHeading";
import { LinkButton, Notice, SectionHeading, Table } from "@/design-system";
import { formatBRL } from "@/features/payments/schema";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { cancelledReminderReason } from "@/features/notifications/cancelled-reason";
import { ReviewButton } from "@/features/notifications/ReviewButton";
import { prisma } from "@/lib/prisma";
import { tripPath } from "@/features/trips/path";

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
      amountCents: true,
      plan: { select: { name: true } },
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

  const when = (date: Date) => {
    const parts = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(date);
    const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
    return `${part("day")}/${part("month")} · ${part("hour")}:${part("minute")}`;
  };

  const rows = notifications.map((notification) => {
    const charge = chargesById.get(notification.referenceId);
    const reason = charge && notification.status === "CANCELLED"
      ? cancelledReminderReason({
        status: charge.status,
        remindersStoppedAt: charge.remindersStoppedAt,
        consented: Boolean(charge.member.user.paymentReminderConsentAt),
      })
      : null;
    const nextStep = notification.status === "REVIEW_REQUIRED"
      ? (
        <span className="reminder-review">
          <small>Confira no painel do Resend se o e-mail saiu antes de concluir a revisão.</small>
          <ReviewButton tripId={tripId} notificationId={notification.id} />
        </span>
      )
      : reason ? `Motivo: ${reason}`
      : notification.sentAt ? `Enviado em ${when(notification.sentAt)}`
      : notification.status === "PENDING" || notification.status === "PROCESSING" ? "Aguardar o envio"
      : "—";
    return {
      key: notification.id,
      cells: [
        charge?.member.user.name ?? "Participante",
        charge ? `${charge.plan.name} · ${formatBRL(charge.amountCents)}` : "—",
        when(notification.scheduledFor),
        labels[notification.status] ?? notification.status,
        nextStep,
      ],
    };
  });

  return (
    <main className="members-page payments-page">
      <PageHeading
        title="Lembretes com contexto e consentimento."
        description={`${membership.trip.name} · Acompanhe os lembretes de pagamento por e-mail.`}
      />
      <div className="payments-page__links">
        <LinkButton variant="secondary" href={tripPath(tripSlug, "payments")}>Agendar numa cobrança</LinkButton>
        <LinkButton variant="ghost" href="/settings/profile">Preferências e consentimento</LinkButton>
      </div>

      <section className="payments-page__section" aria-labelledby="reminders-heading">
        <SectionHeading id="reminders-heading" title="Últimos lembretes" />
        {rows.length ? (
          <Table
            caption="Últimos 100 lembretes"
            columns={[
              { label: "Participante", strong: true },
              { label: "Cobrança" },
              { label: "Agendamento" },
              { label: "Estado" },
              { label: "Próximo passo", align: "end" },
            ]}
            rows={rows}
          />
        ) : <p className="payments-page__empty">Nenhum lembrete encontrado para esta viagem.</p>}
      </section>

      <Notice title="Enviado não significa entregue">
        “Enviado” significa que o Resend aceitou o e-mail; se ele não chegou, confira no painel do Resend. Revise os resultados incertos antes de tentar de novo. Lembretes exigem consentimento e não são duplicados.
      </Notice>
    </main>
  );
}
