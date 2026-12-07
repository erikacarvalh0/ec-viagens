import { describe, expect, it } from "vitest";

import { contrastRatio, generateTripPalette, tripPaletteSchema } from "./theme";

describe("trip palettes", () => {
  it.each(["#FFFFFF", "#000000", "#FFFF00", "#00FF00", "#FF0000", "#6143B9", "#187F72", "#0000FF"])("generates accessible deterministic colors for %s", (color) => {
    const palette = generateTripPalette(color);
    expect(tripPaletteSchema.parse(palette)).toEqual(palette);
    expect(generateTripPalette(color.toLowerCase())).toEqual(palette);
    for (const background of ["#FFFFFF", palette.background, palette.subtle, palette.surfaceTint]) {
      expect(contrastRatio(palette.primary, background)).toBeGreaterThanOrEqual(4.5);
    }
    for (const foreground of [palette.primary, palette.primaryHover, palette.primaryActive]) {
      expect(contrastRatio(foreground, palette.onPrimary)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it.each(["red", "#fff", "#12345678", "url(test)"])("rejects invalid color %s", (color) => {
    expect(() => generateTripPalette(color)).toThrow();
  });
});
