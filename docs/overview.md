# Overview

`/dashboard` ("Visão geral", layouts 01–03) summarizes what matters to the
user. Its data comes from `loadOverview` (`src/features/dashboard/summary.ts`).

## Which version

The role is per trip and the overview is outside any trip, so it follows the
**featured trip**: the next trip (the active trip starting soonest from
today, as on the trip list), or the first active trip when none has a future
date.

- Admin of the featured trip → layout 01.
- A member with a title there (van coordination, organization) → layout 03.
- Anyone else → layout 02.
- No active trips → the trip list's first-visit state (layout 05). With
  archived trips, it asks for the "próximo" (not "primeiro") encounter and
  lists them below as regular cards, newest first, with "Ver histórico".
  With an active trip, archived ones don't show here.

## What each version shows

- **Admin**: the featured trip's people and open invitations, received and
  outstanding amounts with their share of the expected total, what needs
  attention (pending invitations, members without a transport mode) and the
  finance card. Amounts come from the financial report's calculation
  (`buildFinancialReport` with `chargeProgress`), so they match
  `/trips/<slug>/payments/report`.
- **Participant**: active trips, their own open charges across active trips,
  the trips where they haven't given a transport mode, and those as
  pending items with links to the trip's pages.
- **Responsible**: their title in the featured trip, their own open charges
  and, for van coordination, how many people want a van. That count shows
  only when the travel page shows them the van group (they are interested
  in a van themselves): a title grants no access. Otherwise the card shows
  their own transport.

"Transport informed" means a transport mode is set, as in the admins'
travel summary. The layout's van split by leg ("4 na ida e volta") isn't
shown: van interest is for the whole trip.

Trip cards: the featured trip first on the dark card, labeled by the role
("VOCÊ ADMINISTRA ESTA VIAGEM", "Gerenciar viagem"), then the next one.
