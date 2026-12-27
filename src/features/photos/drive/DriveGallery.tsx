
import { EmptyState, LinkButton, Notice } from "@/design-system";
import { logUnexpectedError } from "@/lib/errors";
import { tripPath } from "@/features/trips/path";

import { PhotoDownloadLink } from "../PhotoDownloadLink";
import { DriveFolderForm, DriveShareSteps } from "./DriveFolderForm";
import { type DriveFolder, type DrivePhoto, getDriveFolder, listDrivePhotos, serviceAccountEmail } from "./google";

/** Drive's own page for a file or folder (opens for people the folder is shared with). */
const driveFileUrl = (fileId: string) => `https://drive.google.com/file/d/${fileId}/view`;
const driveFolderUrl = (folderId: string) => `https://drive.google.com/drive/folders/${folderId}`;

type Loaded =
  | { status: "ok"; folder: DriveFolder; photos: DrivePhoto[]; nextPageToken: string | null }
  | { status: "no-access" }
  | { status: "unavailable" };

async function load(folderId: string, pageToken?: string): Promise<Loaded> {
  try {
    const folder = await getDriveFolder(folderId);
    if (!folder) return { status: "no-access" };
    const page = await listDrivePhotos(folderId, pageToken);
    return { status: "ok", folder, ...page };
  } catch (error) {
    logUnexpectedError("photos.drive.gallery", error);
    return { status: "unavailable" };
  }
}

/** The trip's gallery when it shows a Google Drive folder. */
export async function DriveGallery({
  tripId,
  tripSlug,
  folderId,
  isAdmin,
  pageToken,
}: {
  tripId: string;
  tripSlug: string;
  folderId: string;
  isAdmin: boolean;
  pageToken?: string;
}) {
  const loaded = await load(folderId, pageToken);
  const unlink = isAdmin && <DriveFolderForm tripId={tripId} linked serviceAccountEmail={serviceAccountEmail()} />;

  if (loaded.status === "no-access") {
    return (
      <>
        <Notice tone="warning" title="A galeria está indisponível">
          {isAdmin
            ? "O app perdeu o acesso à pasta do Drive. Compartilhe a pasta de novo seguindo os passos abaixo, ou desvincule e vincule outra."
            : "As fotos desta viagem estão indisponíveis no momento. Avise uma administradora."}
        </Notice>
        {isAdmin && <DriveShareSteps serviceAccountEmail={serviceAccountEmail()} />}
        {unlink}
      </>
    );
  }
  if (loaded.status === "unavailable") {
    return (
      <Notice tone="warning" title="Não foi possível carregar as fotos">
        O Google Drive não respondeu agora. Tente novamente em alguns minutos.
      </Notice>
    );
  }

  const { folder, photos, nextPageToken } = loaded;
  const gallery = tripPath(tripSlug, "photos");
  return (
    <>
      <Notice title={`Pasta “${folder.name}” no Google Drive`}>
        As fotos aparecem aqui só para as participantes desta viagem. Para adicionar fotos, envie pela{" "}
        <a className="ec-link" href={driveFolderUrl(folder.id)} target="_blank" rel="noopener noreferrer">pasta no Drive</a>.
      </Notice>
      {unlink}
      {photos.length ? (
        <ul className="photo-grid" aria-label="Fotos da viagem">
          {photos.map((photo) => (
            <li key={photo.id} className="photo-card">
              <div className="photo-card__media">
                {/* The image URL is authenticated and private, not an external CDN. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/trips/${tripId}/drive-photos/${photo.id}`}
                  alt={photo.caption || "Foto da viagem"}
                  loading="lazy"
                  width={360}
                  height={360}
                  className="photo-image"
                />
                <PhotoDownloadLink href={`/api/trips/${tripId}/drive-photos/${photo.id}?download=1`} caption={photo.caption} />
              </div>
              <div className="photo-card__body">
                {photo.caption && <p className="photo-card__caption">{photo.caption}</p>}
                <p className="photo-card__meta">
                  {photo.ownerName ? `Enviada por ${photo.ownerName} em ` : "Enviada em "}
                  {photo.createdAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                </p>
                <p className="photo-card__links">
                  <a className="ec-link" href={`/api/trips/${tripId}/drive-photos/${photo.id}?size=large`} target="_blank" rel="noopener noreferrer">
                    Ver foto maior
                  </a>
                  <a className="ec-link" href={driveFileUrl(photo.id)} target="_blank" rel="noopener noreferrer">Abrir no Drive</a>
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="Nenhuma foto na pasta ainda." description="As fotos enviadas para a pasta do Drive aparecem aqui." />}
      {(nextPageToken || pageToken) && (
        <nav className="photos-page__pages" aria-label="Páginas da galeria">
          {pageToken && <LinkButton variant="ghost" href={gallery}>Voltar às fotos recentes</LinkButton>}
          {nextPageToken && <LinkButton variant="secondary" href={`${gallery}?page=${encodeURIComponent(nextPageToken)}`}>Ver mais fotos</LinkButton>}
        </nav>
      )}
    </>
  );
}
