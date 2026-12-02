import { describe, expect, it } from "vitest";

import { generateTripPalette } from "@/features/trips/theme";

import { tripThemeVariables } from "./theme";

describe("trip theme variables", () => {
  it("does not override the default theme without a palette", () => {
    expect(tripThemeVariables(null)).toBeUndefined();
    expect(tripThemeVariables()).toBeUndefined();
  });

  it("maps stored colors without changing semantic status colors", () => {
    const palette = generateTripPalette("#187F72");
    const variables = tripThemeVariables(palette);
    expect(variables).toMatchObject({
      "--ec-primary": palette.primary,
      "--ec-primary-hover": palette.primaryHover,
      "--ec-background": palette.background,
      "--ec-brand-primary": palette.brandPrimary,
      "--ec-brand-negative-secondary": palette.brandNegativeSecondary,
    });
    for (const token of ["--ec-error", "--ec-success", "--ec-warning"]) {
      expect(variables).not.toHaveProperty(token);
    }
  });
});
