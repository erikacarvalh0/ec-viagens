
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/design-system";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { buildFinancialReport } from "@/features/payments/report";
import { chargeProgress } from "@/features/payments/status";
import { financialReportCsv } from "@/features/payments/export";
import { formatBRL } from "@/features/payments/schema";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ tripSlug: string }> };

export default async function TripFinancialReportPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug, { adminOnly: true });
  const tripId = membership.trip.id;

  const [charges, members] = await Promise.all([
    prisma.charge.findMany({
      where: { plan: { tripId } },
      select: {
        id: true,
        memberId: true,
        amountCents: true,
        status: true,
        dueAt: true,
        installments: { select: { amountCents: true, status: true } },
      },
    }),
    prisma.tripMember.findMany({
      where: { tripId },
      select: { id: true, user: { select: { name: true } } },
      orderBy: { user: { name: "asc" } },
    }),
  ]);

  const report = buildFinancialReport(charges.map((charge) => ({
    id: charge.id,
    memberId: charge.memberId,
    amountCents: charge.amountCents,
    ...chargeProgress(charge),
  })));
  const csv = financialReportCsv(members.map((member) => ({
    name: member.user.name,
    ...(report.byMember[member.id] ?? { expectedCents: 0, paidCents: 0, outstandingCents: 0 }),
  })));

  return (
    <main className="members-page">
      <PageHeader backHref={`/trips/${tripSlug}/payments`} backLabel="Voltar aos pagamentos" eyebrow="RELATÓRIO FINANCEIRO" title={membership.trip.name} />
      <p>Resumo das cobranças registradas nesta viagem.</p>

      <section className="payment-plans" aria-label="Resumo financeiro">
        {[
          { label: "Total previsto", amount: report.expectedCents },
          { label: "Recebido", amount: report.paidCents },
          { label: "Pendente", amount: report.pendingCents },
          { label: "Vencido", amount: report.overdueCents },
          { label: "A receber", amount: report.outstandingCents },
        ].map((item) => (
          <Card key={item.label} padding="lg">
            <h2>{item.label}</h2>
            <strong>{formatBRL(item.amount)}</strong>
          </Card>
        ))}
      </section>

      <a download={`relatorio-financeiro-${tripSlug}.csv`} href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`}>
        Exportar relatório CSV
      </a>
      <h2>Situação por participante</h2>
      <section className="payment-plans">
        {members.map((member) => {
          const balance = report.byMember[member.id] ?? {
            expectedCents: 0,
            paidCents: 0,
            outstandingCents: 0,
          };

          return (
            <Card key={member.id} padding="lg">
              <h3>{member.user.name}</h3>
              <p>Previsto: {formatBRL(balance.expectedCents)}</p>
              <p>Pago: {formatBRL(balance.paidCents)}</p>
              <p>A receber: {formatBRL(balance.outstandingCents)}</p>
            </Card>
          );
        })}
      </section>
      <p>
        Valores cancelados ou reembolsados não entram no total previsto.
        Este relatório reflete os registros locais atualizados pelos webhooks.
      </p>
    </main>
  );
}
