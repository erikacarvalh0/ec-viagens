import { ColorIcon, ColorWordmark, NegativeIcon, NegativeWordmark } from "./BrandArtwork";

type BrandLogoProps = {
  variant?: "color" | "negative";
  compact?: boolean;
  className?: string;
  decorative?: boolean;
  size?: number;
};

export function BrandLogo({
  variant = "color",
  compact = false,
  className,
  decorative = false,
  size = 64,
}: BrandLogoProps) {
  const Artwork = compact
    ? variant === "negative" ? NegativeIcon : ColorIcon
    : variant === "negative" ? NegativeWordmark : ColorWordmark;
  const width = compact ? size : variant === "negative" ? 226 : 228;
  const height = compact ? size : 118;

  return (
    <Artwork
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : "vamos juntas"}
      width={width}
      height={height}
      className={className}
    />
  );
}
