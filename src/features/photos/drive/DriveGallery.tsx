import Link from "next/link";

import { Card } from "@/design-system";
import { logUnexpectedError } from "@/lib/errors";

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
        <p>
          {isAdmin
            ? "O app perdeu o acesso à pasta do Drive. Compartilhe a pasta de novo seguindo os passos abaixo, ou desvincule e vincule outra."
            : "As fotos desta viagem estão indisponíveis no momento. Avise uma administradora."}
        </p>
        {isAdmin && <DriveShareSteps serviceAccountEmail={serviceAccountEmail()} />}
        {unlink}
      </>
    );
  }
  if (loaded.status === "unavailable") {
    return <p>Não foi possível carregar as fotos do Google Drive agora. Tente novamente em alguns minutos.</p>;
  }

  const { folder, photos, nextPageToken } = loaded;
  const gallery = `/trips/${tripSlug}/photos`;
  return (
    <>
      <p>
        As fotos vêm da pasta <strong>{folder.name}</strong> do Google Drive e aparecem aqui só para as participantes
        desta viagem. Para adicionar fotos, envie pela{" "}
        <a href={driveFolderUrl(folder.id)} target="_blank" rel="noopener noreferrer">pasta no Drive</a>.
      </p>
      {unlink}
      <section className="payment-plans">
        {photos.map((photo) => (
          <Card key={photo.id} padding="md">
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
            <p>
              <a href={`/api/trips/${tripId}/drive-photos/${photo.id}?size=large`} target="_blank" rel="noopener noreferrer">
                Ver foto maior
              </a>
            </p>
            <p><a href={driveFileUrl(photo.id)} target="_blank" rel="noopener noreferrer">Abrir no Drive</a></p>
            {photo.caption && <p>{photo.caption}</p>}
            <p>
              {photo.ownerName ? `Enviada por ${photo.ownerName} em ` : "Enviada em "}
              {photo.createdAt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
            </p>
          </Card>
        ))}
        {!photos.length && <p>Nenhuma foto na pasta ainda.</p>}
        {nextPageToken && (
          <Link href={`${gallery}?page=${encodeURIComponent(nextPageToken)}`}>Ver mais fotos →</Link>
        )}
        {pageToken && <Link href={gallery}>Voltar às fotos recentes</Link>}
      </section>
    </>
  );
}
