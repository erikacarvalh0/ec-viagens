import { z } from "zod";

export const TRIP_THEME_VERSION = 1;
export const themeColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/).transform((value) => value.toUpperCase());

const keys = [
  "primary", "primaryHover", "primaryActive", "onPrimary", "subtle",
  "surfaceTint", "border", "accent", "focus", "background",
  "brandPrimary", "brandSecondary", "brandNegativePrimary", "brandNegativeSecondary",
] as const;

export const tripPaletteSchema = z.object(Object.fromEntries(
  keys.map((key) => [key, themeColorSchema]),
) as Record<(typeof keys)[number], typeof themeColorSchema>).strict();

export type TripPalette = z.infer<typeof tripPaletteSchema>;

type RGB = [number, number, number];
function rgb(hex: string): RGB {
  return [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255) as RGB;
}
function linear(value: number) {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrastRatio(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

// OKLab coordinates, equivalent to OKLCH when hue and chroma are held fixed.
function toLab(hex: string): RGB {
  const [r, g, b] = rgb(hex).map(linear);
  const l = Math.cbrt(0.4122214708*r + 0.5363325363*g + 0.0514459929*b);
  const m = Math.cbrt(0.2119034982*r + 0.6806995451*g + 0.1073969566*b);
  const s = Math.cbrt(0.0883024619*r + 0.2817188376*g + 0.6299787005*b);
  return [0.2104542553*l + 0.793617785*m - 0.0040720468*s,
    1.9779984951*l - 2.428592205*m + 0.4505937099*s,
    0.0259040371*l + 0.7827717662*m - 0.808675766*s];
}
function fromLab(lightness: number, a: number, b: number): string {
  for (let step = 0; step <= 100; step++) {
    const scale = 1 - step / 100;
    const x = a * scale;
    const y = b * scale;
    const l = (lightness + 0.3963377774*x + 0.2158037573*y) ** 3;
    const m = (lightness - 0.1055613458*x - 0.0638541728*y) ** 3;
    const s = (lightness - 0.0894841775*x - 1.291485548*y) ** 3;
    const channels = [4.0767416621*l - 3.3077115913*m + 0.2309699292*s,
      -1.2684380046*l + 2.6097574011*m - 0.3413193965*s,
      -0.0041960863*l - 0.7034186147*m + 1.707614701*s];
    if (channels.every((value) => value >= -0.000001 && value <= 1.000001)) {
      return "#" + channels.map((value) => {
        const v = Math.max(0, Math.min(1, value));
        const srgb = v <= 0.0031308 ? 12.92*v : 1.055*v**(1/2.4)-0.055;
        return Math.round(srgb*255).toString(16).padStart(2, "0");
      }).join("").toUpperCase();
    }
  }
  throw new Error("Unable to map theme color into sRGB");
}

export function generateTripPalette(input: string): TripPalette {
  const color = themeColorSchema.parse(input);
  const [l, a, b] = toLab(color);
  const tone = (lightness: number, chroma = 1) => fromLab(lightness, a * chroma, b * chroma);
  const subtle = tone(0.94, 0.35);
  const surfaceTint = tone(0.97, 0.25);
  const background = tone(0.985, 0.15);
  let level = Math.min(l, 0.58);
  let primary = tone(level);
  while ([subtle, surfaceTint, background, "#FFFFFF"].some((bg) => contrastRatio(primary, bg) < 4.5)) {
    level -= 0.01;
    primary = tone(Math.max(0, level));
  }
  const primaryHover = tone(Math.max(0, level - 0.06));
  const primaryActive = tone(Math.max(0, level - 0.12));
  return {
    primary, primaryHover, primaryActive, onPrimary: "#FFFFFF",
    subtle, surfaceTint, background, border: tone(0.82, 0.45),
    accent: primary, focus: primary,
    brandPrimary: primaryHover, brandSecondary: primary,
    brandNegativePrimary: tone(0.98, 0.2), brandNegativeSecondary: tone(0.92, 0.35),
  };
}
