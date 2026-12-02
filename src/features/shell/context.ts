import type { TripPalette } from "@/features/trips/theme";
import type { MemberRole } from "@prisma/client";

/** A trip of the signed-in user, as the app shell needs it. */
export type ShellTrip = {
  slug: string;
  name: string;
  startsAt?: string;
  endsAt?: string;
  role: MemberRole;
  /** Holds a title (organization, van coordination): shown as "Responsável". */
  responsible: boolean;
  archived: boolean;
  themePalette?: TripPalette | null;
};

export type ShellRole = "admin" | "responsible" | "participant";

export type NavId = "overview" | "trips" | "participants" | "payments" | "transport" | "gallery" | "history";

export type ShellContext = {
  /** The trip whose pages are open, if any. */
  trip: (ShellTrip & { shellRole: ShellRole }) | null;
  /** The menu item that is current. */
  active: NavId | null;
  /** Breadcrumb: where the page lives, then the page. */
  crumbs: [string, string];
};

export function shellRole(trip: Pick<ShellTrip, "role" | "responsible">): ShellRole {
  if (trip.role === "ADMIN") return "admin";
  return trip.responsible ? "responsible" : "participant";
}

const tripPages: Array<[RegExp, NavId, string]> = [
  [/^\/overview$/, "trips", "Resumo da viagem"],
  [/^\/edit$/, "trips", "Editar viagem"],
  [/^\/members$/, "participants", "Participantes"],
  [/^\/members\/invitations$/, "participants", "Convites"],
  [/^\/travel$/, "transport", "Meu transporte"],
  [/^\/travel\/group$/, "transport", "Transporte do grupo"],
  [/^\/payments$/, "payments", "Pagamentos"],
  [/^\/payments\/report$/, "payments", "Relatório financeiro"],
  [/^\/payments\/notifications$/, "payments", "Lembretes por e-mail"],
  [/^\/photos$/, "gallery", "Galeria"],
];

const spacePages: Record<string, [NavId | null, string, string]> = {
  "/dashboard": ["overview", "Meu espaço", "Visão geral"],
  "/trips": ["trips", "Meu espaço", "Viagens"],
  "/history": ["history", "Meu espaço", "Histórico de viagens"],
  "/participants": ["participants", "Meu espaço", "Participantes"],
  "/payments": ["payments", "Meu espaço", "Pagamentos"],
  "/transport": ["transport", "Meu espaço", "Transporte"],
  "/gallery": ["gallery", "Meu espaço", "Galeria"],
  "/settings/profile": [null, "Minha conta", "Meu perfil"],
  "/settings/notifications": [null, "Minha conta", "Preferências de comunicação"],
};

/** Which trip, menu item and breadcrumb a path belongs to. */
export function resolveShellContext(pathname: string, trips: ShellTrip[]): ShellContext {
  const tripPath = /^\/trips\/([^/]+)(\/.*)?$/.exec(pathname);
  if (tripPath) {
    const slug = decodeURIComponent(tripPath[1]);
    const found = trips.find((trip) => trip.slug === slug);
    const rest = tripPath[2] ?? "";
    const page = tripPages.find(([pattern]) => pattern.test(rest));
    if (found) {
      // An archived trip's own pages belong to the history.
      const active = page?.[1] === "trips" && found.archived ? "history" : page?.[1] ?? null;
      // An archived trip's page is reached from the history (layout 34).
      const crumbs: [string, string] = found.archived && rest === "/overview"
        ? ["Histórico", found.name]
        : [found.name, page?.[2] ?? "Viagem"];
      return { trip: { ...found, shellRole: shellRole(found) }, active, crumbs };
    }
    // A trip the user can't see: nothing about it is shown.
    return { trip: null, active: null, crumbs: ["Meu espaço", "Viagem"] };
  }
  const [active, area, label] = spacePages[pathname] ?? [null, "Meu espaço", ""];
  return { trip: null, active, crumbs: [area, label] };
}
