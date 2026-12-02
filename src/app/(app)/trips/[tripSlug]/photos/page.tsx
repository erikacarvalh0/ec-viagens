import { PageHeading } from "@/components/PageHeading";
import { driveGalleryEnabled, galleryEnabled, photosEnabled } from "@/features/photos/availability";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Button, Card, EmptyState, Notice } from "@/design-system";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { PhotoUploadForm } from "@/features/photos/PhotoUploadForm";
import { DriveFolderForm } from "@/features/photos/drive/DriveFolderForm";
import { DriveGallery } from "@/features/photos/drive/DriveGallery";
import { serviceAccountEmail } from "@/features/photos/drive/google";
import { DeletePhotoButton } from "@/features/photos/DeletePhotoButton";
import { EditCaptionForm } from "@/features/photos/EditCaptionForm";
import { PHOTO_PAGE_SIZE, getNextPhotoCursor, photoPageSchema } from "@/features/photos/pagination";
import { buildPhotoFilter, photoGalleryHref, photoGalleryQuerySchema } from "@/features/photos/filters";
import { prisma } from "@/lib/prisma";

export default async function TripPhotosPage({
  params,
  searchParams,
}: { params: Promise<{ tripSlug: string }>; searchParams: Promise<{ cursor?: string; uploaderId?: string; search?: string; captioned?: string; page?: string }> }) {
  const { tripSlug } = await params;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug);
  const tripId = membership.trip.id;
  if (!galleryEnabled()) notFound();
  const query = await searchParams;
  const isAdmin = membership.role === "ADMIN";
  const header = <PageHeading title="As memórias da viagem." description={`${membership.trip.name} · Galeria de fotos.`} />;
  // An admin may link a Drive folder whenever the service account is configured.
  const linkFolder = isAdmin && driveGalleryEnabled() && (
    <DriveFolderForm tripId={tripId} linked={false} serviceAccountEmail={serviceAccountEmail()} />
  );

  if (driveGalleryEnabled() && membership.trip.driveFolderId) {
    // Drive's page tokens are opaque; an invalid one only makes Drive return an error.
    const pageToken = typeof query.page === "string" && query.page.length <= 2000 ? query.page : undefined;
    return (
      <main className="members-page">
        {header}
        <DriveGallery
          tripId={tripId}
          tripSlug={tripSlug}
          folderId={membership.trip.driveFolderId}
          isAdmin={isAdmin}
          pageToken={pageToken}
        />
      </main>
    );
  }

  if (!photosEnabled()) {
    // Layout 33, as the state before a Drive folder is linked.
    return (
      <main className="members-page gallery-empty">
        {header}
        <EmptyState
          title="A galeria ainda não tem uma pasta."
          description={isAdmin
            ? "Vincule uma pasta do Google Drive abaixo para o grupo ver e baixar as fotos."
            : "Uma administradora pode vincular uma pasta do Google Drive para o grupo ver as fotos."}
        />
        {linkFolder}
        <Notice title="As fotos ficam no Google Drive">
          A pasta é vinculada por uma administradora e as fotos aparecem somente para quem participa desta viagem.
        </Notice>
      </main>
    );
  }

  const parsed = photoPageSchema.safeParse(query);
  const cursor = parsed.success ? parsed.data.cursor : undefined;
  const filtersResult = photoGalleryQuerySchema.safeParse(query);
  const filters = filtersResult.success ? filtersResult.data : {};
  const uploaders = await prisma.user.findMany({
    where: { memberships: { some: { tripId } } },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  const allowedUploader = filters.uploaderId && uploaders.some((user) => user.id === filters.uploaderId)
    ? filters.uploaderId : undefined;
  const safeFilters = { ...filters, uploaderId: allowedUploader };
  const photos = await prisma.photo.findMany({
    where: { ...buildPhotoFilter(tripId, safeFilters), ...(cursor ? { id: { lt: cursor } } : {}) },
    include: { uploadedBy: { select: { name: true } } },
    orderBy: { id: "desc" },
    take: PHOTO_PAGE_SIZE + 1,
  });

  const nextCursor = getNextPhotoCursor(photos);
  const visiblePhotos = photos.slice(0, PHOTO_PAGE_SIZE);

  return (
    <main className="members-page">
      {header}
      <p>As fotos são privadas e acessíveis somente às participantes desta viagem.</p>
      {linkFolder}
      <PhotoUploadForm tripId={tripId} />
      <form method="get" action={`/trips/${tripSlug}/photos`}>
        <label htmlFor="photo-search">Buscar na legenda</label>
        <input id="photo-search" name="search" maxLength={100} defaultValue={safeFilters.search || ""} />
        <label htmlFor="photo-uploader">Enviada por</label>
        <select id="photo-uploader" name="uploaderId" defaultValue={safeFilters.uploaderId || ""}>
          <option value="">Todas as participantes</option>
          {uploaders.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
        </select>
        <label htmlFor="photo-captioned">Legendas</label>
        <select id="photo-captioned" name="captioned" defaultValue={safeFilters.captioned || ""}>
          <option value="">Todas as fotos</option>
          <option value="yes">Somente fotos com legenda</option>
        </select>
        <Button type="submit">Filtrar fotos</Button>
        <Link href={`/trips/${tripSlug}/photos`}>Limpar filtros</Link>
      </form>
      <section className="payment-plans">
        {visiblePhotos.map((photo) => (
          <Card key={photo.id} padding="md">
            {/* The image URL is authenticated and private, not an external CDN. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/trips/${tripId}/photos/${photo.id}?size=thumb`}
              alt={photo.caption || "Foto da viagem"}
              loading="lazy"
              width={360}
              height={360}
              className="photo-image"
            />
            <p><a href={`/api/trips/${tripId}/photos/${photo.id}`} target="_blank" rel="noopener noreferrer">Ver foto maior</a></p>
            <p><a href={`/api/trips/${tripId}/photos/${photo.id}?download=1`}>Baixar foto</a></p>
            {photo.caption && <p>{photo.caption}</p>}
            <p>Enviada por {photo.uploadedBy.name}</p>
            {(isAdmin || photo.uploadedById === membership.userId) && (
              <>
                <EditCaptionForm
                  tripId={tripId}
                  photoId={photo.id}
                  initialCaption={photo.caption || ""}
                />
                <DeletePhotoButton tripId={tripId} photoId={photo.id} />
              </>
            )}
          </Card>
        ))}
        {!photos.length && <p>Nenhuma foto adicionada ainda.</p>}
        {nextCursor && (
          <Link href={photoGalleryHref(tripSlug, safeFilters, nextCursor)}>
            Ver fotos anteriores →
          </Link>
        )}
        {cursor && <Link href={photoGalleryHref(tripSlug, safeFilters)}>Voltar às fotos recentes</Link>}
      </section>
    </main>
  );
}
