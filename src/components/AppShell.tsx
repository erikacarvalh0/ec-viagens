"use client";

import {
  CalendarDays,
  Camera,
  CarFront,
  ChevronDown,
  History,
  LayoutGrid,
  Menu,
  UserRound,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { BrandLogo } from "@/components/BrandLogo";
import { NavigationContent, useNavigationLoader } from "@/components/NavigationLoader";
import { Badge, Select } from "@/design-system";
import { logout } from "@/features/auth/actions";
import { resolveShellContext, type NavId, type ShellRole, type ShellTrip } from "@/features/shell/context";

import { tripPath } from "@/features/trips/path";
import { sortTripsByPriority } from "@/features/trips/sort";
import { tripThemeVariables } from "@/features/shell/theme";

type AppShellProps = {
  userName: string;
  today: string;
  trips: ShellTrip[];
  galleryEnabled: boolean;
  children: ReactNode;
};

type NavItem = { id: NavId; label: string; href: string; icon: LucideIcon };

const ROLE_BADGE: Record<ShellRole, string> = {
  admin: "Admin",
  participant: "Participante",
  responsible: "Responsável",
};

/** The box at the bottom of the menu, from EC/Sidebar. */
const ROLE_NOTE: Record<ShellRole | "space", [string, string]> = {
  space: ["Seu papel é por viagem.", "Em cada viagem, você pode administrar ou participar."],
  admin: ["Seu papel é por viagem.", "Aqui, você administra. Em outras, pode participar."],
  participant: ["Tudo para participar.", "Veja suas informações e combine com o grupo."],
  responsible: ["Uma função, em grupo.", "A função não concede permissões de admin."],
};

/**
 * Sidebar, top bar and content area of every signed-in page. Inside a trip
 * the menu leads to that trip's pages and shows the role the user has there;
 * elsewhere it leads to pages that ask which trip.
 */
export function AppShell({ userName, today, trips, galleryEnabled, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { trip, active, crumbs } = resolveShellContext(pathname, trips);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigation = useNavigationLoader();
  const role = trip?.shellRole;
  const base = trip ? `/trips/${encodeURIComponent(trip.slug)}` : null;
  const participating = role === "participant" || role === "responsible";

  // A link followed on a phone closes the menu it was in.
  useEffect(() => setMenuOpen(false), [pathname]);

  const main: NavItem[] = [
    { id: "overview", label: "Visão geral", href: "/dashboard", icon: LayoutGrid },
    { id: "trips", label: "Viagens", href: "/trips", icon: CalendarDays },
    { id: "participants", label: participating ? "Meu grupo" : "Participantes", href: base ? `${base}/members` : "/participants", icon: Users },
    { id: "payments", label: participating ? "Meus pagamentos" : "Pagamentos", href: base ? `${base}/payments` : "/payments", icon: Wallet },
    { id: "transport", label: "Transporte", href: base ? `${base}/travel/group` : "/transport", icon: CarFront },
    ...(galleryEnabled
      ? [{ id: "gallery", label: "Galeria", href: base ? `${base}/photos` : "/gallery", icon: Camera } as NavItem]
      : []),
  ];
  const selectableTrips = sortTripsByPriority(trips.filter((item) => !item.archived || item.slug === trip?.slug), today);
  const [noteTitle, noteText] = ROLE_NOTE[role ?? "space"];

  const link = ({ id, label, href, icon: Icon }: NavItem) => (
    <Link key={id} href={href} className="nav-item" aria-current={active === id ? "page" : undefined}>
      <Icon aria-hidden="true" size={20} strokeWidth={1.7} />
      {label}
    </Link>
  );

  return (
    <div className="shell" style={tripThemeVariables(trip?.themePalette)} onClickCapture={navigation.onClickCapture}>
      <aside className="sidebar" data-open={menuOpen || undefined}>
        <div className="sidebar__head">
          <Link href="/dashboard" className="brand">
            <BrandLogo className="brand__logo" />
          </Link>
          <button
            type="button"
            className="sidebar__toggle"
            aria-expanded={menuOpen}
            aria-controls="sidebar-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
            Menu
          </button>
        </div>

        <div className="sidebar__menu" id="sidebar-menu">
          <nav aria-label="Navegação principal" className="sidebar__nav">
            {main.slice(0, 2).map(link)}
            <div className="sidebar__trip-selector">
              <label className="sidebar__label" htmlFor="sidebar-trip">Viagem atual</label>
              <Select
                id="sidebar-trip"
                value={trip?.slug ?? ""}
                onChange={(event) => {
                  const slug = event.target.value;
                  navigation.start();
                  router.push(slug ? tripPath(slug, "overview") : "/dashboard");
                  setMenuOpen(false);
                }}
              >
                <option value="">Selecione...</option>
                {selectableTrips.map((item) => (
                  <option key={item.slug} value={item.slug}>{item.name}</option>
                ))}
              </Select>
            </div>
            {main.slice(2).map(link)}
            <div className="sidebar__history">
              {link({ id: "history", label: "Histórico de viagens", href: "/history", icon: History })}
            </div>
          </nav>

          <div className="sidebar__note">
            <p className="sidebar__note-title">{noteTitle}</p>
            <p>{noteText}</p>
          </div>
        </div>
      </aside>

      <div className="shell__main">
        <header className="topbar">
          <p className="topbar__crumbs">
            {crumbs[0]}
            {crumbs[1] && <> / <span>{crumbs[1]}</span></>}
          </p>
          <div className="topbar__account">
            {role && <Badge className="topbar__role">{ROLE_BADGE[role].toUpperCase()}</Badge>}
            <details className="user-menu" key={pathname}>
              <summary>
                Olá, {userName.split(" ")[0]}
                <UserRound aria-hidden="true" size={20} strokeWidth={1.7} className="user-menu__icon" />
                <ChevronDown aria-hidden="true" size={14} strokeWidth={1.7} />
              </summary>
              <div className="user-menu__panel">
                <Link href="/settings/profile">Meu perfil</Link>
                <form action={logout}>
                  <button type="submit">Sair</button>
                </form>
              </div>
            </details>
          </div>
        </header>

        <NavigationContent pending={navigation.pending}>{children}</NavigationContent>
      </div>
    </div>
  );
}
