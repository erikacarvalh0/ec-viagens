import { photosEnabled } from "@/features/photos/availability";
import { findTripMembership } from "@/features/members/permissions";
import { downloadPrivatePhoto } from "@/features/photos/storage";
import { auth } from "@/lib/auth";
import { logUnexpectedError } from "@/lib/errors";
import { refuseFileRequest } from "@/lib/refusal";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ tripId: string; photoId: string }> },
) {
  if (!photosEnabled()) return refuseFileRequest(request, 404);
  const { tripId, photoId } = await params;
  const userId = (await auth())?.user?.id;
  if (!userId) return refuseFileRequest(request, 401);
  if (!(await findTripMembership(tripId, userId))) return refuseFileRequest(request, 403);

  const photo = await prisma.photo.findFirst({
    where: { id: photoId, tripId },
    select: { storageKey: true, thumbnailKey: true },
  });
  if (!photo) return refuseFileRequest(request, 404);

  try {
    const searchParams = new URL(request.url).searchParams;
    const isDownload = searchParams.get("download") === "1";
    const isThumbnail = !isDownload && searchParams.get("size") === "thumb";
    const key = isThumbnail && photo.thumbnailKey ? photo.thumbnailKey : photo.storageKey;
    const response = await downloadPrivatePhoto(key);
    const bytes = await response.arrayBuffer();
    return new Response(bytes, {
      headers: {
        "Content-Type": key.endsWith(".png") ? "image/png" : "image/jpeg",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        ...(isDownload ? {
          "Content-Disposition": `attachment; filename="trip-photo-${photoId}.${key.endsWith(".png") ? "png" : "jpg"}"`,
        } : {}),
      },
    });
  } catch (error) {
    logUnexpectedError("api.photos.download", error);
    return new Response("Storage unavailable", { status: 502 });
  }
}
