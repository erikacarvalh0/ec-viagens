
import { Wallet } from "lucide-react";

import { PageHeading } from "@/components/PageHeading";
import { Metric, Notice, SectionHeading, Table } from "@/design-system";
import { count, percent } from "@/features/dashboard/format";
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

  const progressed = charges.map((charge) => ({
    id: charge.id,
    memberId: charge.memberId,
    amountCents: charge.amountCents,
    ...chargeProgress(charge),
  }));
  const report = buildFinancialReport(progressed);
  // Who has something overdue, and how many charges are still open.
  const overdueMembers = new Set(progressed.filter((charge) => charge.status === "OVERDUE").map((charge) => charge.memberId));
  const openCharges = progressed.filter((charge) => charge.status === "PENDING" || charge.status === "OVERDUE").length;
  const csv = financialReportCsv(members.map((member) => ({
    name: member.user.name,
    ...(report.byMember[member.id] ?? { expectedCents: 0, paidCents: 0, outstandingCents: 0 }),
  })));

  const situation = (memberId: string, balance: { expectedCents: number; outstandingCents: number }) => {
    if (!balance.expectedCents) return "Sem cobranças";
    if (overdueMembers.has(memberId)) return "Com atraso";
    return balance.outstandingCents ? "A vencer" : "Em dia";
  };
  const empty = { expectedCents: 0, paidCents: 0, outstandingCents: 0 };

  return (
    <main className="members-page payments-page">
      <PageHeading
        title="Uma visão clara das contas."
        description={`${membership.trip.name} · Totais da viagem e saldo por participante.`}
        action={(
          <a
            className="ec-button ec-button--primary ec-button--md ec-link-button"
            download={`relatorio-financeiro-${tripSlug}.csv`}
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`}
          >
            Exportar CSV
          </a>
        )}
      />

      <ul className="overview__metrics" aria-label="Resumo financeiro">
        <li><Metric icon={Wallet} label="Previsto" value={formatBRL(report.expectedCents)} detail="Sem cancelados e reembolsados" /></li>
        <li><Metric icon={Wallet} label="Recebido" value={formatBRL(report.paidCents)} detail={`${percent(report.paidCents, report.expectedCents)}% do total previsto`} /></li>
        <li><Metric icon={Wallet} label="Pendente total" value={formatBRL(report.outstandingCents)}
          detail={report.overdueCents ? `Inclui ${formatBRL(report.overdueCents)} vencidos` : "Nada vencido"} /></li>
      </ul>

      {report.outstandingCents > 0 && (
        <Notice title="Como ler os totais">
          {report.overdueCents
            ? `${formatBRL(report.overdueCents)} vencidos já estão nos ${formatBRL(report.outstandingCents)} pendentes. Os ${formatBRL(report.pendingCents)} restantes ainda não venceram.`
            : `Os ${formatBRL(report.outstandingCents)} pendentes ainda não venceram.`}
        </Notice>
      )}

      <section className="payments-page__section" aria-labelledby="balance-heading">
        <SectionHeading id="balance-heading" title="Saldo por participante" />
        <Table
          caption="Saldo por participante"
          columns={[
            { label: "Participante", strong: true },
            { label: "Previsto" },
            { label: "Recebido" },
            { label: "Pendente" },
            { label: "Situação", align: "end" },
          ]}
          rows={[
            ...members.map((member) => {
              const balance = report.byMember[member.id] ?? empty;
              return {
                key: member.id,
                cells: [member.user.name, formatBRL(balance.expectedCents), formatBRL(balance.paidCents), formatBRL(balance.outstandingCents), situation(member.id, balance)],
              };
            }),
            {
              key: "total",
              cells: [
                `Total · ${count(members.length, "pessoa", "pessoas")}`,
                formatBRL(report.expectedCents),
                formatBRL(report.paidCents),
                formatBRL(report.outstandingCents),
                count(openCharges, "cobrança em aberto", "cobranças em aberto"),
              ],
            },
          ]}
        />
      </section>
      <p className="payments-page__footnote">
        Cancelamentos e reembolsos são preservados no histórico e não compõem o previsto.
        Este relatório reflete os registros locais atualizados pelos webhooks.
      </p>
    </main>
  );
}
