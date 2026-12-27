import { Users, Wallet } from "lucide-react";

import { MetricRow } from "@/components/MetricRow";
import { PageHeading } from "@/components/PageHeading";
import { SavedToast } from "@/components/SavedToast";
import { LinkButton, Notice, TripCard } from "@/design-system";
import { AdminAttention, AdminFinance } from "@/features/dashboard/AdminPanels";
import { count } from "@/features/dashboard/format";
import { loadAdminSummary } from "@/features/dashboard/summary";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { formatBRL } from "@/features/payments/schema";
import { deletionBlockers } from "@/features/trips/deletion-blockers";
import { ArchiveTripButton } from "@/features/trips/ArchiveTripButton";
import { DeleteTripButton } from "@/features/trips/DeleteTripButton";
import { memberTrips } from "@/features/trips/member-trips";
import { tripPath } from "@/features/trips/path";
import { nextTripId, tripCardProps } from "@/features/trips/trip-card";
import { tripSubtitle } from "@/features/trips/trip";
import { MeetingPlace, TripTabs } from "@/features/trips/TripPage";
import { brazilDate } from "@/lib/dates";

type PageProps = {
  params: Promise<{ tripSlug: string }>;
  searchParams: Promise<{ salvo?: string }>;
};

/**
 * A trip's page: the admin summary (layout 08), the details for everyone else
 * (07), or the archived trip (34). Group numbers only reach admins.
 */
export default async function TripOverviewPage({ params, searchParams }: PageProps) {
  const { tripSlug } = await params;
  const { salvo } = await searchParams;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug);
  const trips = await memberTrips(membership.userId);
  const trip = trips.find((each) => each.id === membership.trip.id);
  if (!trip) throw new Error("A member's trip is missing from their trips.");
  const isAdmin = membership.role === "ADMIN";
  const archived = Boolean(trip.archivedAt);
  const path = (page: string) => tripPath(trip.slug, page);
  const saved = salvo === "1" && <SavedToast message="Viagem atualizada." />;

  if (archived) {
    const card = tripCardProps(trip, { next: false, today: brazilDate(new Date()) });
    return (
      <main className="trip-page">
        <PageHeading
          title={trip.name}
          description={tripSubtitle(trip, "Viagem arquivada")}
          action={isAdmin ? <ArchiveTripButton tripId={trip.id} tripName={trip.name} archived variant="primary" /> : undefined}
        />
        {saved}
        <div className="trip-page__card">
          <TripCard
            {...card}
            eyebrow="CONSULTA AO HISTÓRICO"
            supporting="Os registros desta viagem estão preservados."
            actionLabel="Ver registros"
            href={path("payments")}
          />
        </div>
        <TripTabs slug={trip.slug} current="overview" />
        <MeetingPlace trip={trip} />
        <Notice title="Viagem arquivada">
          Participantes, funções e deslocamentos são preservados. O acesso aos registros financeiros continua seguindo seu papel na viagem.
        </Notice>
        {isAdmin && (
          <div className="trip-page__danger">
            <DeleteTripButton tripId={trip.id} tripName={trip.name} slug={trip.slug} archived blockers={await deletionBlockers(trip.id)} />
          </div>
        )}
      </main>
    );
  }

  if (isAdmin) {
    const admin = await loadAdminSummary(trip.id, trip.memberCount);
    return (
      <main className="trip-page">
        <PageHeading
          title={trip.name}
          description={tripSubtitle(trip, "Você administra esta viagem.")}
          action={<LinkButton href={path("edit")}>Editar viagem</LinkButton>}
        />
        {saved}
        <MetricRow items={[
          { icon: Users, label: "Participantes", value: count(admin.memberCount, "pessoa", "pessoas"),
            detail: admin.pendingInvitations ? `${count(admin.pendingInvitations, "convite aguarda", "convites aguardam")} aceite` : "Nenhum convite pendente" },
          { icon: Wallet, label: "Valor previsto", value: formatBRL(admin.expectedCents), detail: `${formatBRL(admin.paidCents)} já recebidos` },
          { icon: Wallet, label: "Pendente total", value: formatBRL(admin.outstandingCents),
            detail: admin.overdueCents ? `Inclui ${formatBRL(admin.overdueCents)} em atraso` : "Nada em atraso" },
        ]} />
        <div className="overview__panels">
          <AdminAttention trip={trip} admin={admin} />
          <AdminFinance trip={trip} admin={admin} />
        </div>
        <nav className="trip-page__actions" aria-label="Administração da viagem">
          <LinkButton variant="secondary" href={path("members")}>Participantes e funções</LinkButton>
          <LinkButton variant="secondary" href={path("travel")}>Transporte do grupo</LinkButton>
          <LinkButton variant="secondary" href={path("payments/report")}>Relatório financeiro</LinkButton>
          {trip.whatsappGroupUrl && (
            <a className="ec-button ec-button--secondary ec-button--md ec-link-button" href={trip.whatsappGroupUrl} target="_blank" rel="noopener noreferrer">
              Grupo no WhatsApp
            </a>
          )}
          <ArchiveTripButton tripId={trip.id} tripName={trip.name} archived={false} variant="ghost" />
        </nav>
        <Notice title="Administração contextual">
          Seu acesso administrativo vale apenas para esta viagem. Responsabilidades não concedem novas permissões.
        </Notice>
      </main>
    );
  }

  const today = brazilDate(new Date());
  const card = tripCardProps(trip, { next: true, today });
  const upcoming = Boolean(trip.startsAt) && trip.startsAt >= today;
  return (
    <main className="trip-page">
      <PageHeading title={trip.name} description="Tudo sobre a viagem e os acessos para organizar o grupo." />
      <div className="trip-page__card">
        <TripCard
          {...card}
          variant="primary"
          eyebrow={nextTripId(trips, today) === trip.id ? "SUA PRÓXIMA VIAGEM" : "EM PLANEJAMENTO"}
          supporting={upcoming ? card.supporting : "Mais um encontro para a memória."}
          actionLabel={undefined}
          href={undefined}
        />
      </div>
      <TripTabs slug={trip.slug} current="overview" />
      <MeetingPlace trip={trip} />
      <Notice title="Espaço privado do grupo">Somente pessoas vinculadas à viagem podem consultar estas informações.</Notice>
    </main>
  );
}
