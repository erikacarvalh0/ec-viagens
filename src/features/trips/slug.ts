import { isPrismaError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

const MAX_SLUG_LENGTH = 60;

/** "Chapada dos Veadeiros 2027!" → "chapada-dos-veadeiros-2027". */
export function slugify(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/, "");
  return slug || "viagem";
}

/** The name's slug, or the first free "-2", "-3"… variant. `excludeTripId` lets a trip keep its own slug. */
export async function availableTripSlug(name: string, excludeTripId?: string): Promise<string> {
  const base = slugify(name);
  const taken = new Set((await prisma.trip.findMany({
    where: { slug: { startsWith: base }, ...(excludeTripId ? { NOT: { id: excludeTripId } } : {}) },
    select: { slug: true },
  })).map((trip) => trip.slug));

  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

/**
 * Runs a write with a free slug, retrying with a fresh one when another trip
 * took it in the meantime (the unique index is the real guarantee).
 */
export async function withTripSlug<T>(
  name: string,
  excludeTripId: string | undefined,
  write: (slug: string) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    const slug = await availableTripSlug(name, excludeTripId);
    try {
      return await write(slug);
    } catch (error) {
      if (attempt >= 3 || !isPrismaError(error, "P2002")) throw error;
    }
  }
}
