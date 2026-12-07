import { findTripMembership } from "@/features/members/permissions";
import { driveGalleryEnabled } from "@/features/photos/availability";
import { THUMBNAIL_SIZES, fetchDrivePhotoFile, fetchDrivePhotoPreview } from "@/features/photos/drive/google";
import { attachmentDisposition } from "@/lib/content-disposition";
import { auth } from "@/lib/auth";
import { logUnexpectedError } from "@/lib/errors";
import { refuseFileRequest } from "@/lib/refusal";

export const runtime = "nodejs";

/**
 * A photo of the trip's Drive folder, for members only: `?size=large` for the
 * bigger version, `?download=1` for the original file as a download.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ tripId: string; fileId: string }> },
) {
  if (!driveGalleryEnabled()) return refuseFileRequest(request, 404);
  const { tripId, fileId } = await params;
  const userId = (await auth())?.user?.id;
  if (!userId) return refuseFileRequest(request, 401);
  const member = await findTripMembership(tripId, userId);
  if (!member) return refuseFileRequest(request, 403);
  const folderId = member.trip.driveFolderId;
  if (!folderId) return refuseFileRequest(request, 404);

  const searchParams = new URL(request.url).searchParams;
  if (searchParams.get("download") === "1") {
    try {
      const file = await fetchDrivePhotoFile(folderId, fileId);
      if (!file) return refuseFileRequest(request, 404);
      return new Response(file.body, {
        headers: {
          "Content-Type": file.mimeType,
          "Content-Disposition": attachmentDisposition(file.name),
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (error) {
      logUnexpectedError("api.drivePhotos.download", error);
      return new Response("Storage unavailable", { status: 502 });
    }
  }

  const size = searchParams.get("size") === "large"
    ? THUMBNAIL_SIZES.large
    : THUMBNAIL_SIZES.thumb;

  try {
    const preview = await fetchDrivePhotoPreview(folderId, fileId, size);
    if (!preview) return refuseFileRequest(request, 404);

    const contentType = preview.headers.get("content-type") ?? "";
    if (!contentType.startsWith("image/")) return new Response("Storage unavailable", { status: 502 });

    return new Response(preview.body, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logUnexpectedError("api.drivePhotos.preview", error);
    return new Response("Storage unavailable", { status: 502 });
  }
}
