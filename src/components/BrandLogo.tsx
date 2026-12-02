import Image from "next/image";

type BrandLogoProps = {
  variant?: "color" | "negative";
  compact?: boolean;
  className?: string;
};

export function BrandLogo({
  variant = "color",
  compact = false,
  className,
}: BrandLogoProps) {
  const suffix = variant === "negative" ? "neg" : "cor";
  const width = compact ? 64 : variant === "negative" ? 226 : 228;
  const height = compact ? 64 : 118;

  return (
    <Image
      src={`/brand/${compact ? "icon" : "logotipo"}_${suffix}.svg`}
      alt="vamos juntas"
      width={width}
      height={height}
      className={className}
      unoptimized
    />
  );
}
