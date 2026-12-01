import { PageHeader } from "@/components/PageHeader";
import { driveGalleryEnabled, galleryEnabled as isGalleryEnabled } from "@/features/photos/availability";
import Link from "next/link";

import { Card } from "@/design-system";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { formatBRL } from "@/features/payments/schema";
import { chargeProgress } from "@/features/payments/status";
import { buildTripOverview } from "@/features/trips/overview";
import { ArchiveTripButton } from "@/features/trips/ArchiveTripButton";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ tripSlug: string }> };

export default async function TripOverviewPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug);
  const tripId = membership.trip.id;
  const galleryEnabled = isGalleryEnabled();
  // Photos in a Drive folder are counted in Drive, not in the app.
  const photosInDrive = driveGalleryEnabled() && Boolean(membership.trip.driveFolderId);
  const isAdmin = membership.role === "ADMIN";
  const [memberCount, photoCount, charges] = await Promise.all([
    prisma.tripMember.count({ where: { tripId } }),
    galleryEnabled && !photosInDrive ? prisma.photo.count({ where: { tripId } }) : Promise.resolve(0),
    prisma.charge.findMany({
      where: { plan: { tripId }, ...(!isAdmin ? { memberId: membership.id } : {}) },
      select: { amountCents: true, status: true, dueAt: true, installments: { select: { amountCents: true, status: true } } },
    }),
  ]);
  const summary = buildTripOverview({
    memberCount,
    photoCount,
    charges: charges.map((charge) => ({ amountCents: charge.amountCents, ...chargeProgress(charge) })),
  });
  return (
    <main className="members-page">
      <PageHeader backHref="/dashboard" backLabel="Voltar às viagens" eyebrow="VISÃO GERAL" title={membership.trip.name} />
      {membership.trip.archivedAt && <p>Esta viagem está arquivada. Os dados continuam disponíveis.</p>}
      {isAdmin && <ArchiveTripButton tripId={tripId} archived={Boolean(membership.trip.archivedAt)} />}
      <p>{isAdmin ? "Resumo da viagem" : "Resumo da viagem e dos seus pagamentos"}</p>
      <section className="payment-plans" aria-label="Indicadores da viagem">
        <Card padding="lg">
          <h2>Participantes</h2>
          <strong>{summary.memberCount}</strong>
          <p><Link href={`/trips/${tripSlug}/members`}>Ver participantes</Link></p>
        </Card>
        {galleryEnabled && <Card padding="lg">
          <h2>Fotos</h2>
          {photosInDrive ? <p>Na pasta do Google Drive</p> : <strong>{summary.photoCount}</strong>}
          <p><Link href={`/trips/${tripSlug}/photos`}>Abrir galeria</Link></p>
        </Card>}
        <Card padding="lg">
          <h2>{isAdmin ? "Valor total previsto" : "Total das suas cobranças"}</h2>
          <strong>{formatBRL(summary.totalCents)}</strong>
          <p>Pago: {formatBRL(summary.paidCents)}</p>
          <p>Em aberto: {formatBRL(summary.outstandingCents)}</p>
          <p>Cobranças vencidas: {summary.overdueCount}</p>
          <p><Link href={`/trips/${tripSlug}/payments`}>Ver pagamentos</Link></p>
        </Card>
      </section>
      <nav aria-label="Áreas da viagem">
        <p><Link href={`/trips/${tripSlug}/travel`}>Transporte e caronas</Link></p>
        {isAdmin && <p><Link href={`/trips/${tripSlug}/edit`}>Editar dados da viagem</Link></p>}
        {isAdmin && <p><Link href={`/trips/${tripSlug}/payments/report`}>Relatório financeiro</Link></p>}
      </nav>
    </main>
  );
}
