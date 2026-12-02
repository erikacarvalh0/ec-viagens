import { ArrowRight, CalendarDays, MapPin, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export type TripCardProps = {
  /** `primary` for the next trip, `secondary` for other active ones, `archived` for the history. */
  variant?: "primary" | "secondary" | "archived";
  /** The user's role in the trip, shown as a badge. */
  role: string;
  /** Short uppercase label at the top right ("SUA PRÓXIMA VIAGEM"). */
  eyebrow: string;
  name: string;
  location: string;
  dates: string;
  people: string;
  /** One line beside the action ("Faltam 52 dias. Já está chegando!"). */
  supporting: ReactNode;
  actionLabel: string;
  href: string;
  /** The heading level of the trip name in the page outline. */
  headingLevel?: 2 | 3;
};

/**
 * EC/TripCard: a trip with its role, destination, dates and people. The
 * whole card follows its one link, whose name says which trip it opens.
 */
export function TripCard({
  variant = "secondary",
  role,
  eyebrow,
  name,
  location,
  dates,
  people,
  supporting,
  actionLabel,
  href,
  headingLevel = 2,
}: TripCardProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <article className={`ec-trip-card ec-trip-card--${variant}`}>
      <div className="ec-trip-card__top">
        <span className="ec-trip-card__role">{role}</span>
        <span className="ec-trip-card__eyebrow">{eyebrow}</span>
      </div>
      <Heading className="ec-trip-card__name">{name}</Heading>
      <p className="ec-trip-card__facts">
        <span><MapPin aria-hidden="true" size={16} strokeWidth={1.7} />{location}</span>
        <span aria-hidden="true">·</span>
        <span><CalendarDays aria-hidden="true" size={16} strokeWidth={1.7} />{dates}</span>
      </p>
      <p className="ec-trip-card__facts">
        <span><Users aria-hidden="true" size={16} strokeWidth={1.7} />{people}</span>
      </p>
      <div className="ec-trip-card__footer">
        <span>{supporting}</span>
        <Link href={href} className="ec-trip-card__action" aria-label={`${actionLabel}: ${name}`}>
          {actionLabel}
          <ArrowRight aria-hidden="true" size={16} strokeWidth={1.7} />
        </Link>
      </div>
    </article>
  );
}
