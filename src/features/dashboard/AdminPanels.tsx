import { CarFront, Users } from "lucide-react";
import Link from "next/link";

import { AttentionCard, Badge, type AttentionItem } from "@/design-system";
import { formatBRL } from "@/features/payments/schema";
import { tripPath } from "@/features/trips/path";

import { count, percent } from "./format";
import type { AdminSummary } from "./summary";

type Trip = { name: string; slug: string };

/** EC/Attention/Admin: what the trip's admins should follow up, with where to act. */
export function AdminAttention({ trip, admin }: { trip: Trip; admin: AdminSummary }) {
  const items: AttentionItem[] = [];
  if (admin.pendingInvitations > 0) {
    items.push({
      icon: Users,
      title: `${count(admin.pendingInvitations, "convite aguarda", "convites aguardam")} aceite`,
      text: `${trip.name} · Acompanhe os convites enviados.`,
      link: { label: "Gerenciar convites", href: tripPath(trip.slug, "members") },
    });
  }
  if (admin.missingTransport > 0) {
    items.push({
      icon: CarFront,
      title: count(admin.missingTransport, "pessoa sem transporte informado", "pessoas sem transporte informado"),
      text: `${trip.name} · Veja quem falta em "Informações pendentes".`,
      // The group's page names who is missing and sends reminders.
      link: { label: "Consultar deslocamentos", href: tripPath(trip.slug, "travel/group") },
    });
  }
  return (
    <AttentionCard
      title="Atenção do administrador"
      badge={items.length > 0 ? count(items.length, "pendência", "pendências") : undefined}
      items={items}
      empty="Nada pendente por aqui."
    />
  );
}

/** EC/Finance/Admin: the trip's expected, received and pending amounts, from the financial report. */
export function AdminFinance({ trip, admin }: { trip: Trip; admin: AdminSummary }) {
  return (
    <section className="ec-panel overview__finance" aria-label={`Financeiro · ${trip.name}`}>
      <div className="ec-panel__head">
        <h2>Financeiro · {trip.name}</h2>
        <Link href={tripPath(trip.slug, "payments/report")} className="ec-link">Ver relatório →</Link>
      </div>
      {admin.expectedCents === 0 ? (
        <p className="overview__none">Nenhuma cobrança emitida nesta viagem ainda. <Link href={tripPath(trip.slug, "payments")} className="ec-link">Criar um plano de pagamento →</Link></p>
      ) : (
        <>
          <p className="overview__total"><strong>{formatBRL(admin.expectedCents)}</strong> previstos na viagem</p>
          <dl className="overview__rows">
            <div>
              <dt>Recebido<small>Pagamentos registrados</small></dt>
              <dd><Badge tone="success">{percent(admin.paidCents, admin.expectedCents)}%</Badge><strong>{formatBRL(admin.paidCents)}</strong></dd>
            </div>
            <div>
              <dt>Pendente<small>{count(admin.openCharges, "cobrança em aberto", "cobranças em aberto")}{admin.overdueCents > 0 && ` · ${formatBRL(admin.overdueCents)} em atraso`}</small></dt>
              <dd><Badge tone="warning">{percent(admin.outstandingCents, admin.expectedCents)}%</Badge><strong>{formatBRL(admin.outstandingCents)}</strong></dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}
