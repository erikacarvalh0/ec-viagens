import type { TripCardProps } from "@/design-system";
import { tripThemeVariables } from "@/features/shell/theme";
import type { TripPalette } from "./theme";
import type { ShellRole } from "@/features/shell/context";

import { sortTripsByPriority, tripDatePriority } from "./sort";
import { formatTripDates, tripPlace, type Trip } from "./trip";

/** A trip in the user's lists, with the user's role in it and its size. */
export type TripSummary = Trip & {
  role: ShellRole;
  memberCount: number;
  themePalette?: TripPalette | null;
};

export const ROLE_LABEL: Record<ShellRole, string> = {
  admin: "Administradora",
  participant: "Participante",
  responsible: "Responsável",
};

const MONTH_NAMES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/** Whole days from `today` to `date`, both calendar dates (YYYY-MM-DD). */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

/** The active trip that starts soonest, today or later: the card shown first and highlighted. */
export function nextTripId(trips: Trip[], today: string): string | null {
  const upcoming = sortTripsByPriority(trips.filter((trip) => !trip.archivedAt && tripDatePriority(trip, today) < 2), today);
  return upcoming[0]?.id ?? null;
}

function countdown(trip: Trip, today: string): string | null {
  if (!trip.startsAt) return null;
  const days = daysUntil(trip.startsAt, today);
  if (days < 0 && tripDatePriority(trip, today) === 0) return "A viagem está acontecendo. Aproveite!";
  if (days === 0) return "É hoje! Boa viagem.";
  if (days === 1) return "Falta 1 dia. Já está chegando!";
  if (days > 1) return `Faltam ${days} dias. Já está chegando!`;
  return null;
}

/** "JULHO DE 2026": when an archived trip happened (or was archived, without dates). */
function archivedLabel(trip: Trip): string {
  const date = trip.startsAt || trip.archivedAt?.slice(0, 10) || "";
  if (!date) return "Arquivada";
  const [year, month] = date.split("-");
  return `${MONTH_NAMES[Number(month) - 1]} de ${year}`.toUpperCase();
}

/** What the trip lists put on a trip's card. */
export function tripCardProps(trip: TripSummary, { next, today }: { next: boolean; today: string }): TripCardProps {
  const archived = Boolean(trip.archivedAt);
  return {
    style: tripThemeVariables(trip.themePalette),
    variant: archived ? "archived" : next ? "primary" : "secondary",
    role: archived ? "Arquivada" : ROLE_LABEL[trip.role],
    eyebrow: archived ? archivedLabel(trip) : tripDatePriority(trip, today) === 0 ? "EM ANDAMENTO" : tripDatePriority(trip, today) === 3 ? "ENCERRADA" : next ? "SUA PRÓXIMA VIAGEM" : "EM PLANEJAMENTO",
    name: trip.name,
    location: tripPlace(trip) || "Destino a definir",
    dates: formatTripDates(trip),
    people: trip.memberCount === 1 ? "1 participante" : `${trip.memberCount} participantes`,
    supporting: archived
      ? "Uma história para revisitar."
      : (next && countdown(trip, today)) || "Mais um encontro para a memória.",
    actionLabel: archived ? "Ver histórico" : "Ver viagem",
    href: `/trips/${encodeURIComponent(trip.slug)}/overview`,
    ...(trip.whatsappGroupUrl && !archived ? { groupUrl: trip.whatsappGroupUrl } : {}),
  };
}

const list = new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" });

/**
 * "Você administra o Encontrão e participa do Carnaval…": shown when the user
 * administers some active trips and takes part in others, to say each trip
 * has its own permissions. Null otherwise.
 */
export function roleContextText(trips: TripSummary[]): string | null {
  const active = trips.filter((trip) => !trip.archivedAt);
  const administered = active.filter((trip) => trip.role === "admin").map((trip) => trip.name);
  const joined = active.filter((trip) => trip.role !== "admin").map((trip) => trip.name);
  if (administered.length === 0 || joined.length === 0) return null;
  return `Você administra ${list.format(administered)} e participa de ${list.format(joined)}. As permissões são independentes.`;
}
