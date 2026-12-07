import { prisma } from "@/lib/prisma";

/**
 * What keeps a trip from being deleted, with the same rules deleteEmptyTrip
 * checks again when deleting: charges (financial history) and photos.
 */
export async function deletionBlockers(tripId: string): Promise<{ charges: boolean; photos: boolean }> {
  const [photoCount, chargeCount] = await Promise.all([
    prisma.photo.count({ where: { tripId } }),
    prisma.charge.count({ where: { plan: { tripId } } }),
  ]);
  return { charges: chargeCount > 0, photos: photoCount > 0 };
}
