import { z } from "zod";

import states from "@/features/profile/brazil-states";
import { calendarDateToUtcNoon } from "@/lib/dates";
import { issuesByField } from "@/lib/field-errors";

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(`${value}T00:00:00.000Z`);
  return year > 0 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const tripDate = z.string().refine((value) => !value || validDate(value), "Informe uma data válida.");

const tripFields = {
  themeColor: z.string().trim().regex(/^(?:#[0-9a-fA-F]{6})?$/, "Informe uma cor hexadecimal válida.").transform((value) => value.toUpperCase()).optional(),
  name: z
    .string()
    .trim()
    .min(3, "Informe um nome com pelo menos 3 caracteres.")
    .max(100, "O nome deve ter no máximo 100 caracteres."),
  startsAt: tripDate,
  endsAt: tripDate,
  locationName: z.string().trim().max(120, "O destino deve ter no máximo 120 caracteres."),
  // Optional in requests, so a form loaded before the field existed still saves.
  address: z.string().trim().max(200, "O endereço deve ter no máximo 200 caracteres.").default(""),
  mapUrl: z.string().trim().max(2048, "O link do mapa deve ter no máximo 2048 caracteres."),
  // Optional in requests, like `address`. The city is checked against the
  // state's list on the server (tripLocationError), which has the full data.
  state: z.string().trim().refine((value) => !value || states.some(({ uf }) => uf === value), "Escolha um estado da lista.").default(""),
  city: z.string().trim().max(100, "Escolha uma cidade da lista.").default(""),
  whatsappGroupUrl: z.string().trim().max(2048, "O link do grupo deve ter no máximo 2048 caracteres.").default(""),
};

/** A WhatsApp group invite link: https://chat.whatsapp.com/<code>. */
export function isWhatsappGroupUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "chat.whatsapp.com" && !url.username && !url.password && url.pathname.length > 1;
  } catch {
    return false;
  }
}

export const tripDraftSchema = z
  .object(tripFields)
  .superRefine((value, context) => {
    if (value.startsAt && value.endsAt && value.endsAt < value.startsAt) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsAt"],
        message: "A data de retorno não pode ser anterior à data de ida.",
      });
    }

    if (value.city && !value.state) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["city"], message: "Escolha o estado antes da cidade." });
    }

    if (value.whatsappGroupUrl && !isWhatsappGroupUrl(value.whatsappGroupUrl)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["whatsappGroupUrl"],
        message: "Cole o link de convite do grupo (https://chat.whatsapp.com/...).",
      });
    }

    if (value.mapUrl) {
      try {
        const url = new URL(value.mapUrl);

        if (url.protocol !== "https:" || url.username || url.password) {
          throw new Error("Insecure URL");
        }
      } catch {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["mapUrl"],
          message: "Informe um link HTTPS válido para o mapa.",
        });
      }
    }
  });

export type TripDraft = z.infer<typeof tripDraftSchema>;

/** The draft held by a trip form's fields. */
export function tripDraftFromForm(form: HTMLFormElement): TripDraft {
  const data = new FormData(form);
  const field = (name: keyof TripDraft) => String(data.get(name) ?? "");
  return {
    themeColor: data.has("themeColor") ? field("themeColor") : undefined,
    name: field("name"),
    startsAt: field("startsAt"),
    endsAt: field("endsAt"),
    locationName: field("locationName"),
    address: field("address"),
    mapUrl: field("mapUrl"),
    state: field("state"),
    city: field("city"),
    whatsappGroupUrl: field("whatsappGroupUrl"),
  };
}

/** One message per field of the draft, or none when it is valid. */
export function tripDraftErrors(draft: TripDraft) {
  return issuesByField(tripDraftSchema.safeParse(draft));
}

/** Maps a validated draft to the trip columns it controls (empty fields become null). */
export function tripDraftToData(draft: TripDraft) {
  return {
    name: draft.name,
    startsAt: draft.startsAt ? calendarDateToUtcNoon(draft.startsAt) : null,
    endsAt: draft.endsAt ? calendarDateToUtcNoon(draft.endsAt) : null,
    locationName: draft.locationName || null,
    address: draft.address || null,
    mapUrl: draft.mapUrl || null,
    state: draft.state || null,
    city: (draft.state && draft.city) || null,
    whatsappGroupUrl: draft.whatsappGroupUrl || null,
  };
}

export type Trip = TripDraft & {
  id: string;
  /** Address of the trip pages: /trips/[slug]/... */
  slug: string;
  createdAt: string;
  archivedAt?: string | null;
};

/** "Ibiúna, SP", "SP" or "" from the trip's optional city and state. */
export function tripCityState(trip: { city?: string | null; state?: string | null }): string {
  return [trip.city, trip.state].filter(Boolean).join(", ");
}

/** The place and the city, as the cards say where: "Sítio das Pedras · Ibiúna, SP". */
export function tripPlace(trip: { locationName?: string | null; city?: string | null; state?: string | null }): string {
  return [trip.locationName, tripCityState(trip)].filter(Boolean).join(" · ");
}

const MONTHS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

/**
 * The trip's dates as the trip cards show them: "22–25 jan. 2027",
 * "30 jan. – 2 fev. 2027" across months, "30 dez. 2026 – 2 jan. 2027" across
 * years. Calendar dates, so the time zone never shifts a day.
 */
export function formatTripDates(trip: Pick<Trip, "startsAt" | "endsAt">): string {
  const parts = (value: string) => {
    const [year, month, day] = value.split("-");
    return { year, month: MONTHS[Number(month) - 1], day };
  };
  if (!trip.startsAt && !trip.endsAt) return "Datas a definir";
  if (!trip.startsAt || !trip.endsAt) {
    const only = parts(trip.startsAt || trip.endsAt);
    return `${only.day} ${only.month} ${only.year}`;
  }
  const start = parts(trip.startsAt);
  const end = parts(trip.endsAt);
  if (start.year !== end.year) return `${start.day} ${start.month} ${start.year} – ${end.day} ${end.month} ${end.year}`;
  if (start.month !== end.month) return `${start.day} ${start.month} – ${end.day} ${end.month} ${end.year}`;
  if (start.day === end.day) return `${start.day} ${start.month} ${start.year}`;
  return `${start.day}–${end.day} ${end.month} ${end.year}`;
}

const MONTH_NAMES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/**
 * The trip's dates written out, as the trip pages show them: "22 a 25 de
 * janeiro de 2027", "30 de janeiro a 2 de fevereiro de 2027" across months,
 * "30 de dezembro de 2026 a 2 de janeiro de 2027" across years.
 */
export function formatTripDatesLong(trip: Pick<Trip, "startsAt" | "endsAt">): string {
  const parts = (value: string) => {
    const [year, month, day] = value.split("-");
    return { year, month: MONTH_NAMES[Number(month) - 1], day: String(Number(day)) };
  };
  if (!trip.startsAt && !trip.endsAt) return "Datas a definir";
  if (!trip.startsAt || !trip.endsAt || trip.startsAt === trip.endsAt) {
    const only = parts(trip.startsAt || trip.endsAt);
    return `${only.day} de ${only.month} de ${only.year}`;
  }
  const start = parts(trip.startsAt);
  const end = parts(trip.endsAt);
  if (start.year !== end.year) return `${start.day} de ${start.month} de ${start.year} a ${end.day} de ${end.month} de ${end.year}`;
  if (start.month !== end.month) return `${start.day} de ${start.month} a ${end.day} de ${end.month} de ${end.year}`;
  return `${start.day} a ${end.day} de ${end.month} de ${end.year}`;
}

/** Calendar days spent together, both ends included; null without both dates. */
export function tripDayCount(trip: Pick<Trip, "startsAt" | "endsAt">): number | null {
  if (!trip.startsAt || !trip.endsAt) return null;
  return Math.round((Date.parse(`${trip.endsAt}T00:00:00Z`) - Date.parse(`${trip.startsAt}T00:00:00Z`)) / 86_400_000) + 1;
}

/** "Ibiúna, SP · 22 a 25 de janeiro de 2027 · <ending>", leaving out what isn't set. */
export function tripSubtitle(trip: Pick<Trip, "locationName" | "startsAt" | "endsAt"> & { city?: string; state?: string }, ending: string): string {
  return [tripPlace(trip), trip.startsAt || trip.endsAt ? formatTripDatesLong(trip) : "", ending].filter(Boolean).join(" · ");
}
