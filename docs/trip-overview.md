# Trip page

`/trips/:tripSlug/overview` is the trip's page, for its members only (all
queries are trip-scoped and require membership). Its version follows the
user's role there and the trip's state:

- **Admin, active trip** (layout 08): the trip's people and open
  invitations, expected and pending totals (with what is overdue), what
  needs attention (pending invitations, members without a transport mode)
  and the finance card, then links to participants, transport and the
  financial report, and "Arquivar viagem". Numbers come from
  `loadAdminSummary` (`src/features/dashboard/summary.ts`), the financial
  report's calculation, shared with the overview (`docs/overview.md`).
  Cancelled and refunded charges do not count.
- **Anyone else, active trip** (layout 07): the trip's card, the tabs to
  its pages and "Onde vamos nos encontrar" (address or destination, dates
  written out with the days together, "Abrir mapa" when there is a map
  link, opened in a new tab). No group numbers: a member's own charges are
  on the payments page.
- **Archived trip** (layout 34), for everyone: the archived card ("Ver
  registros" leads to the payments page, which keeps following the role),
  the tabs and the meeting place. Admins also get "Restaurar viagem" and
  "Excluir viagem". The breadcrumb reads "Histórico / <trip>".

The tabs are links to the trip's pages (`Tabs` in the design system), not
content swapped in place.

The photo count that used to be here isn't shown: the gallery stays in the
menu.

No schema or environment changes are required.
