import { findTripMembership } from "@/features/members/permissions";
import { driveGalleryEnabled } from "@/features/photos/availability";
import { THUMBNAIL_SIZES, fetchDrivePhotoPreview } from "@/features/photos/drive/google";
import { auth } from "@/lib/auth";
import { logUnexpectedError } from "@/lib/errors";

export const runtime = "nodejs";

/** A photo of the trip's Drive folder, for members only (`?size=large` for the bigger version). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ tripId: string; fileId: string }> },
) {
  if (!driveGalleryEnabled()) return new Response("Not found", { status: 404 });
  const { tripId, fileId } = await params;
  const userId = (await auth())?.user?.id;
  if (!userId) return new Response("Unauthorized", { status: 401 });
  const member = await findTripMembership(tripId, userId);
  if (!member) return new Response("Forbidden", { status: 403 });
  const folderId = member.trip.driveFolderId;
  if (!folderId) return new Response("Not found", { status: 404 });

  const size = new URL(request.url).searchParams.get("size") === "large"
    ? THUMBNAIL_SIZES.large
    : THUMBNAIL_SIZES.thumb;

  try {
    const preview = await fetchDrivePhotoPreview(folderId, fileId, size);
    if (!preview) return new Response("Not found", { status: 404 });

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
