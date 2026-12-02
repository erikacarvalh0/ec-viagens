import type { CSSProperties } from "react";

import type { TripPalette } from "@/features/trips/theme";

/** Map persisted colors without generating or modifying them during navigation. */
export function tripThemeVariables(palette?: TripPalette | null): CSSProperties | undefined {
  if (!palette) return undefined;
  return {
    "--ec-primary": palette.primary,
    "--ec-primary-shadow": "color-mix(in srgb, " + palette.primaryActive + " 25%, transparent)",
    "--ec-primary-hover": palette.primaryHover,
    "--ec-primary-dark": palette.primaryActive,
    "--ec-background": palette.background,
    "--ec-subtle": palette.subtle,
    "--ec-border": palette.border,
    "--ec-focus-color": palette.focus,
    "--ec-surface-tint": palette.surfaceTint,
    "--ec-on-primary": palette.onPrimary,
    "--ec-accent": palette.accent,
    "--ec-inverse-muted": palette.brandNegativeSecondary,
    "--ec-inverse-chip": palette.primary,
    "--ec-inverse-border": palette.brandNegativeSecondary,
    "--ec-brand-primary": palette.brandPrimary,
    "--ec-brand-secondary": palette.brandSecondary,
    "--ec-brand-negative-primary": palette.brandNegativePrimary,
    "--ec-brand-negative-secondary": palette.brandNegativeSecondary,
  } as CSSProperties;
}
