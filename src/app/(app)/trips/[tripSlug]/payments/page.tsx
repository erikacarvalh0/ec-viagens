import { Wallet } from "lucide-react";

import { MetricRow } from "@/components/MetricRow";
import { PageHeading } from "@/components/PageHeading";
import { Badge, LinkButton, Notice, SectionHeading, Table, type TableColumn } from "@/design-system";
import { count, shortDate } from "@/features/dashboard/format";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { ChargeDialog, type ChargeDetails } from "@/features/payments/ChargeDialog";
import { DeletePlanButton } from "@/features/payments/DeletePlanButton";
import { ChargesTable, type FilterableRow } from "@/features/payments/ChargesTable";
import { PaymentsActions } from "@/features/payments/PaymentsActions";
import { formatBRL, planInstallments } from "@/features/payments/schema";
import { CHARGE_STATUS_LABELS, CHARGE_STATUS_TONES, chargeProgress } from "@/features/payments/status";
import { prisma } from "@/lib/prisma";
import { tripPath } from "@/features/trips/path";

type PageProps = { params: Promise<{ tripSlug: string }> };

// Issuing charges for a whole group calls Asaas once per participant.
export const maxDuration = 60;

export default async function TripPaymentsPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug);
  const tripId = membership.trip.id;
  const isAdmin = membership.role === "ADMIN";

  const allPlans = await prisma.paymentPlan.findMany({
    where: { tripId },
    orderBy: { name: "asc" },
    include: {
      charges: {
        where: isAdmin
          ? undefined
          : { memberId: membership.id },
        select: {
          id: true,
          memberId: true,
          status: true,
          amountCents: true,
          asaasPaymentLinkId: true,
          paymentUrl: true,
          dueAt: true,
          reminderDay: true,
          remindersStoppedAt: true,
          member: { select: { user: { select: { name: true, paymentReminderConsentAt: true } } } },
          installments: {
            select: { id: true, number: true, amountCents: true, status: true, dueAt: true, billingType: true, invoiceUrl: true },
            orderBy: { number: "asc" },
          },
        },
      },
    },
  });

  // Participants see only the plans that charge them.
  const plans = isAdmin ? allPlans : allPlans.filter((plan) => plan.charges.length > 0);

  // The latest reminder of each charge, to tell admins when one was cancelled.
  const latestReminders = new Map<string, string>();
  if (isAdmin) {
    const reminders = await prisma.notification.findMany({
      where: {
        kind: "PAYMENT_REMINDER",
        referenceId: { in: plans.flatMap((plan) => plan.charges.map((charge) => charge.id)) },
      },
      orderBy: { scheduledFor: "desc" },
      select: { referenceId: true, status: true },
    });
    for (const reminder of reminders) {
      if (!latestReminders.has(reminder.referenceId)) latestReminders.set(reminder.referenceId, reminder.status);
    }
  }

  const participants = isAdmin
    ? await prisma.tripMember.findMany({
        where: { tripId },
        select: { id: true, user: { select: { name: true } } },
        orderBy: { user: { name: "asc" } },
      })
    : [];

  const dateOf = (date: Date) => date.toLocaleDateString("pt-BR", { timeZone: "UTC" });
  const rows: FilterableRow[] = [];
  let anyOnCard = false;
  let openCents = 0;
  let openCount = 0;
  let paidCents = 0;
  let next: { date: string; label: string } | null = null;

  for (const plan of plans) {
    for (const charge of plan.charges) {
      const { status, paidCents: paid } = chargeProgress(charge);
      const open = status === "PENDING" || status === "OVERDUE";
      const split = charge.installments.length > 1;
      const onCard = split && charge.installments.every((installment) => installment.billingType === "CREDIT_CARD");
      anyOnCard ||= onCard;
      if (status !== "CANCELLED" && status !== "REFUNDED") paidCents += paid;
      if (open) {
        openCents += charge.amountCents - paid;
        openCount += 1;
        const nextInstallment = split ? charge.installments.find((installment) => installment.status === "PENDING" || installment.status === "OVERDUE") : null;
        const due = (nextInstallment?.dueAt ?? charge.dueAt).toISOString().slice(0, 10);
        if (!next || due < next.date) {
          next = { date: due, label: nextInstallment ? `${plan.name} · ${nextInstallment.number}ª parcela` : plan.name };
        }
      }

      const details: ChargeDetails = {
        id: charge.id,
        planName: plan.name,
        memberName: charge.member.user.name,
        amount: formatBRL(charge.amountCents),
        status: { label: CHARGE_STATUS_LABELS[status], tone: CHARGE_STATUS_TONES[status] },
        open,
        split,
        linked: Boolean(charge.asaasPaymentLinkId) || charge.installments.length > 0,
        cancellable: !charge.installments.length,
        paymentUrl: charge.paymentUrl,
        dueDate: dateOf(charge.dueAt),
        // Each installment Asaas billed, with its invoice once there is one.
        invoices: charge.installments.map((installment) => ({
          id: installment.id,
          label: charge.installments.length > 1 ? `${installment.number}ª parcela · ${dateOf(installment.dueAt)}` : `Vencimento ${dateOf(installment.dueAt)}`,
          amount: formatBRL(installment.amountCents),
          status: { label: CHARGE_STATUS_LABELS[installment.status], tone: CHARGE_STATUS_TONES[installment.status] },
          url: installment.invoiceUrl,
        })),
        own: charge.memberId === membership.id,
        reminders: {
          day: charge.reminderDay,
          stopped: Boolean(charge.remindersStoppedAt),
          consented: Boolean(charge.member.user.paymentReminderConsentAt),
          withdrawn: latestReminders.get(charge.id) === "CANCELLED",
        },
      };
      const action = (
        <span className="charge-row__actions">
          {!isAdmin && charge.paymentUrl && open && (
            <a className="ec-link" href={charge.paymentUrl} target="_blank" rel="noopener noreferrer">Pagar</a>
          )}
          <ChargeDialog tripId={tripId} isAdmin={isAdmin} charge={details} />
        </span>
      );
      // A note on the admin's row when reminders need attention.
      // Reminders carry the payment link, so a charge without one gets none.
      const note = !isAdmin || !open ? null
        : !charge.paymentUrl ? "Sem link: não recebe lembretes"
        : charge.remindersStoppedAt ? "Lembretes parados"
        : !charge.member.user.paymentReminderConsentAt && details.reminders.withdrawn ? "Lembrete cancelado" : null;
      const badge = (tone: ChargeDetails["status"]["tone"], label: string, extra?: string | null) => (
        <span className="charge-row__status"><Badge tone={tone}>{label}</Badge>{extra && <small>{extra}</small>}</span>
      );
      const who = isAdmin ? [charge.member.user.name] : [];

      // Bought in installments: one row per installment, as Asaas bills them.
      if (split) {
        // The actions sit on the next installment to pay, or the first one when all are settled.
        const actionIndex = Math.max(0, charge.installments.findIndex((installment) => installment.status === "PENDING" || installment.status === "OVERDUE"));
        charge.installments.forEach((installment, index) => {
          rows.push({
            key: installment.id,
            filter: { text: `${plan.name} ${installment.number}ª parcela ${charge.member.user.name}`, status: CHARGE_STATUS_LABELS[installment.status], plan: plan.name },
            cells: [
              `${plan.name} · ${installment.number}ª parcela`,
              ...who,
              dateOf(installment.dueAt),
              badge(CHARGE_STATUS_TONES[installment.status], CHARGE_STATUS_LABELS[installment.status], index === actionIndex ? note : null),
              formatBRL(installment.amountCents),
              index === actionIndex ? action : "",
            ],
          });
        });
      } else {
        rows.push({
          key: charge.id,
          filter: { text: `${plan.name} ${charge.member.user.name}`, status: details.status.label, plan: plan.name },
          cells: [plan.name, ...who, dateOf(charge.dueAt), badge(details.status.tone, details.status.label, note), formatBRL(charge.amountCents), action],
        });
      }
    }
  }

  const columns: TableColumn[] = [
    { label: "Descrição", strong: true },
    ...(isAdmin ? [{ label: "Participante" }] : []),
    { label: "Vencimento" },
    { label: "Estado" },
    { label: "Valor", align: "end" as const },
    { label: "Ação", align: "end" as const },
  ];
  const chargesTable = !rows.length ? null : isAdmin
    ? <ChargesTable caption="Cobranças da viagem" columns={columns} rows={rows} />
    : <Table caption="Suas cobranças" columns={columns} rows={rows.map(({ key, cells }) => ({ key, cells }))} />;
  const chargesOrEmpty = chargesTable
    ?? <p className="payments-page__empty">{isAdmin ? "Nenhuma cobrança emitida ainda." : "Nenhuma cobrança para você nesta viagem ainda."}</p>;
  const cardNotice = anyOnCard && (
    <Notice title="Parcelado no cartão de crédito">
      O cartão aprova o valor total na compra, então todas as parcelas aparecem pagas. A operadora do cartão cobra uma por mês.
    </Notice>
  );

  if (!isAdmin) {
    return (
      <main className="members-page payments-page">
        <PageHeading title="Tudo certo com a sua parte." description={`${membership.trip.name} · Apenas suas cobranças são exibidas aqui.`} />
        <MetricRow items={[
          { icon: Wallet, label: "Em aberto", value: formatBRL(openCents), detail: count(openCount, "cobrança pendente", "cobranças pendentes") },
          { icon: Wallet, label: "Pago", value: formatBRL(paidCents), detail: paidCents ? "Pagamento registrado" : "Nenhum pagamento ainda" },
          { icon: Wallet, label: "Próximo vencimento", value: next ? shortDate(next.date) : "—", detail: next ? next.label : "Nada em aberto" },
        ]} />
        {chargesOrEmpty}
        {cardNotice}
        <Notice title="Pagamento pelo Asaas">
          Os links abrem o Asaas, onde você escolhe Pix, boleto ou cartão. Em “Detalhes”, escolha o dia do lembrete mensal por e-mail.
        </Notice>
      </main>
    );
  }

  return (
    <main className="members-page payments-page">
      <PageHeading
        title="Contas organizadas, viagem mais leve."
        description={`${membership.trip.name} · Planos de pagamento e cobranças pelo Asaas.`}
        action={(
          <PaymentsActions
            tripId={tripId}
            plans={plans.map((plan) => ({
              id: plan.id,
              name: plan.name,
              maxInstallments: planInstallments(plan),
              chargedMemberIds: plan.charges
                .filter((charge) => charge.status !== "CANCELLED" && charge.status !== "REFUNDED")
                .map((charge) => charge.memberId),
            }))}
            members={participants.map((member) => ({ id: member.id, name: member.user.name }))}
          />
        )}
      />

      <div className="payments-page__links">
        <LinkButton variant="secondary" href={tripPath(tripSlug, "payments/report")}>Relatório financeiro</LinkButton>
        <LinkButton variant="ghost" href={tripPath(tripSlug, "payments/notifications")}>Lembretes de pagamento</LinkButton>
      </div>

      <section className="payments-page__section" aria-labelledby="plans-heading">
        <SectionHeading id="plans-heading" title="Planos de pagamento" />
        {plans.length ? (
          <Table
            caption="Planos de pagamento"
            columns={[
              { label: "Plano", strong: true },
              { label: "Valor por participante" },
              { label: "Vencimento" },
              { label: "Parcelamento" },
              { label: "Cobranças" },
              { label: "Ação", align: "end" },
            ]}
            rows={plans.map((plan) => ({
              key: plan.id,
              cells: [
                plan.name,
                formatBRL(plan.amountCents),
                plan.dueDay ? `Dia ${plan.dueDay}` : "A definir",
                planInstallments(plan) > 1 ? `Em até ${planInstallments(plan)}x` : "À vista",
                count(plan.charges.length, "cobrança", "cobranças"),
                plan.charges.some((charge) => charge.installments.length > 0 || charge.status === "PAID" || charge.status === "REFUNDED")
                  ? <small className="muted">Com pagamentos, não pode ser excluído</small>
                  : <DeletePlanButton tripId={tripId} planId={plan.id} planName={plan.name} chargeCount={plan.charges.length} />,
              ],
            }))}
          />
        ) : <p className="payments-page__empty">Nenhum plano de pagamento cadastrado ainda.</p>}
      </section>

      <section className="payments-page__section" aria-labelledby="charges-heading">
        <SectionHeading id="charges-heading" title="Cobranças da viagem" />
        {chargesOrEmpty}
        {cardNotice}
      </section>
    </main>
  );
}
