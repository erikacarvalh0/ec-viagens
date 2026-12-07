import { MapPin } from "lucide-react";

export type LoaderProps = {
  /** Read by screen readers and shown under the animation. */
  label?: string;
  className?: string;
};

/**
 * EC/Loader: a map pin hopping over its shadow, with three dots on the way.
 * It fades in after a short delay, so a quick page change shows nothing
 * instead of a flash. Without motion (prefers-reduced-motion) it stays still.
 */
export function Loader({ label = "Carregando...", className }: LoaderProps) {
  return (
    <div className={className ? `ec-loader ${className}` : "ec-loader"} role="status" aria-live="polite">
      <div className="ec-loader__art" aria-hidden="true">
        <MapPin className="ec-loader__pin" size={36} strokeWidth={1.8} />
        <span className="ec-loader__shadow" />
        <span className="ec-loader__dots">
          <span />
          <span />
          <span />
        </span>
      </div>
      <p className="ec-loader__label">{label}</p>
    </div>
  );
}
