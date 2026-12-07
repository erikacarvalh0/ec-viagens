import { ArrowRight, CalendarDays, MapPin, MessageCircle, Users } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

export type TripCardProps = {
  /** `primary` for the next trip, `secondary` for other active ones, `archived` for the history. */
  style?: CSSProperties;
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
  /** The card's link; without `href` the card has no action (it is already the trip's page). */
  actionLabel?: string;
  href?: string;
  /** The group's WhatsApp link, shown in the footer above the card's own link. */
  groupUrl?: string;
  /** The heading level of the trip name in the page outline. */
  headingLevel?: 2 | 3;
};

/**
 * EC/TripCard: a trip with its role, destination, dates and people. The
 * whole card follows its one link, whose name says which trip it opens.
 * Without `href` (on the trip's own page) it is a plain summary.
 */
export function TripCard({
  style,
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
  groupUrl,
  headingLevel = 2,
}: TripCardProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <article className={`ec-trip-card ec-trip-card--${variant}`} style={style}>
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
        {groupUrl && (
          <a href={groupUrl} className="ec-trip-card__group" target="_blank" rel="noopener noreferrer" aria-label={`Grupo no WhatsApp: ${name}`}>
            <MessageCircle aria-hidden="true" size={16} strokeWidth={1.7} />
            Grupo
          </a>
        )}
        {href && actionLabel && (
          <Link href={href} className="ec-trip-card__action" aria-label={`${actionLabel}: ${name}`}>
            {actionLabel}
            <ArrowRight aria-hidden="true" size={16} strokeWidth={1.7} />
          </Link>
        )}
      </div>
    </article>
  );
}
