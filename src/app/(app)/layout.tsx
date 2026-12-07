import type { ReactNode } from "react";

import { AppShell } from "@/components/AppShell";
import { galleryEnabled } from "@/features/photos/availability";
import { tripPaletteSchema } from "@/features/trips/theme";
import { brazilDate, toDateInputValue } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

/** Every signed-in page: the menu, top bar and the user's trips for both. */
export default async function SignedInLayout({ children }: { children: ReactNode }) {
  const userId = await requireUserId();
  const [user, memberships] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    prisma.tripMember.findMany({
      where: { userId },
      orderBy: { trip: { createdAt: "desc" } },
      select: {
        role: true,
        trip: { select: { slug: true, name: true, startsAt: true, endsAt: true, archivedAt: true, themePalette: true } },
        _count: { select: { titles: true } },
      },
    }),
  ]);

  return (
    <AppShell
      userName={user?.name ?? ""}
      galleryEnabled={galleryEnabled()}
      today={brazilDate(new Date())}
      trips={memberships.map(({ role, trip, _count }) => ({
        slug: trip.slug,
        name: trip.name,
        startsAt: toDateInputValue(trip.startsAt),
        endsAt: toDateInputValue(trip.endsAt),
        role,
        responsible: _count.titles > 0,
        archived: Boolean(trip.archivedAt),
        themePalette: tripPaletteSchema.safeParse(trip.themePalette).data ?? null,
      }))}
    >
      {children}
    </AppShell>
  );
}
