import { Prisma } from "@prisma/client";

import { generateTripPalette, themeColorSchema, TRIP_THEME_VERSION } from "./theme";

/** Undefined preserves existing themes for older clients; empty restores defaults. */
export function tripThemeData(color: string | undefined, previous?: string | null) {
  if (color === undefined) return {};
  const normalized = color ? themeColorSchema.parse(color) : null;
  if (normalized === (previous ?? null)) return {};
  return {
    themeColor: normalized,
    themePalette: normalized ? generateTripPalette(normalized) : Prisma.DbNull,
    themeVersion: normalized ? TRIP_THEME_VERSION : null,
  };
}
