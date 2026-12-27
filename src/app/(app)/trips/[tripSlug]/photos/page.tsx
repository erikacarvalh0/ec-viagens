import { PageHeading } from "@/components/PageHeading";
import { driveGalleryEnabled, galleryEnabled, photosEnabled } from "@/features/photos/availability";
import { notFound } from "next/navigation";

import { Button, EmptyState, Input, LinkButton, Notice, Select } from "@/design-system";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { PhotoUploadForm } from "@/features/photos/PhotoUploadForm";
import { DriveFolderForm } from "@/features/photos/drive/DriveFolderForm";
import { PhotoDownloadLink } from "@/features/photos/PhotoDownloadLink";
import { DriveGallery } from "@/features/photos/drive/DriveGallery";
import { serviceAccountEmail } from "@/features/photos/drive/google";
import { DeletePhotoButton } from "@/features/photos/DeletePhotoButton";
import { EditCaptionForm } from "@/features/photos/EditCaptionForm";
import { PHOTO_PAGE_SIZE, getNextPhotoCursor, photoPageSchema } from "@/features/photos/pagination";
import { buildPhotoFilter, photoGalleryHref, photoGalleryQuerySchema } from "@/features/photos/filters";
import { prisma } from "@/lib/prisma";
import { tripPath } from "@/features/trips/path";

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
      <main className="members-page photos-page">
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
    <main className="members-page photos-page">
      {header}
      <Notice title="Fotos privadas">As fotos são acessíveis somente às participantes desta viagem.</Notice>
      {linkFolder}
      <div className="photos-page__tools">
        <PhotoUploadForm tripId={tripId} />
        <form className="ec-panel photo-form" method="get" action={tripPath(tripSlug, "photos")} aria-labelledby="photo-filter-title">
          <h2 id="photo-filter-title">Filtrar fotos</h2>
          <div className="form-field">
            <label htmlFor="photo-search">Buscar na legenda</label>
            <Input id="photo-search" name="search" maxLength={100} defaultValue={safeFilters.search || ""} />
          </div>
          <div className="form-field">
            <label htmlFor="photo-uploader">Enviada por</label>
            <Select id="photo-uploader" name="uploaderId" defaultValue={safeFilters.uploaderId || ""}>
              <option value="">Todas as participantes</option>
              {uploaders.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
            </Select>
          </div>
          <div className="form-field">
            <label htmlFor="photo-captioned">Legendas</label>
            <Select id="photo-captioned" name="captioned" defaultValue={safeFilters.captioned || ""}>
              <option value="">Todas as fotos</option>
              <option value="yes">Somente fotos com legenda</option>
            </Select>
          </div>
          <div className="photo-form__actions">
            <Button type="submit">Filtrar fotos</Button>
            <LinkButton variant="ghost" href={tripPath(tripSlug, "photos")}>Limpar filtros</LinkButton>
          </div>
        </form>
      </div>
      {visiblePhotos.length ? (
        <ul className="photo-grid" aria-label="Fotos da viagem">
          {visiblePhotos.map((photo) => (
            <li key={photo.id} className="photo-card">
              <div className="photo-card__media">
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
                <PhotoDownloadLink href={`/api/trips/${tripId}/photos/${photo.id}?download=1`} caption={photo.caption} />
              </div>
              <div className="photo-card__body">
                {photo.caption && <p className="photo-card__caption">{photo.caption}</p>}
                <p className="photo-card__meta">Enviada por {photo.uploadedBy.name}</p>
                <p className="photo-card__links">
                  <a className="ec-link" href={`/api/trips/${tripId}/photos/${photo.id}`} target="_blank" rel="noopener noreferrer">Ver foto maior</a>
                </p>
                {(isAdmin || photo.uploadedById === membership.userId) && (
                  <div className="photo-card__manage">
                    <EditCaptionForm tripId={tripId} photoId={photo.id} initialCaption={photo.caption || ""} />
                    <DeletePhotoButton tripId={tripId} photoId={photo.id} />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="Nenhuma foto adicionada ainda." description="As fotos enviadas pelo grupo aparecem aqui." />}
      {(nextCursor || cursor) && (
        <nav className="photos-page__pages" aria-label="Páginas da galeria">
          {cursor && <LinkButton variant="ghost" href={photoGalleryHref(tripSlug, safeFilters)}>Voltar às fotos recentes</LinkButton>}
          {nextCursor && <LinkButton variant="secondary" href={photoGalleryHref(tripSlug, safeFilters, nextCursor)}>Ver fotos anteriores</LinkButton>}
        </nav>
      )}
    </main>
  );
}
