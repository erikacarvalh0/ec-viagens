# Ride lists

The group's transport page (`/trips/<slug>/travel/group`, layout 18) lists who offers a ride, who needs one, who wants to share
an Uber and who is interested in a van (`getCoordinationGroups` in
`src/features/travel/coordination.ts`).

| List | Shown in full to |
| --- | --- |
| Oferecem carona | admins and whoever needs a ride |
| Precisam de carona | admins and whoever offers a ride |
| Compartilhar Uber | admins and whoever wants to share an Uber |
| Interessados em van | admins and whoever is interested in a van |

Everyone else sees only themselves in a list they belong to, marked
"(você)", with a note on who sees the whole list. So a choice shows on the
page as soon as it is saved, without revealing other participants' choices
to people they do not concern.

A responsibility (such as van coordination) shows nothing more: the page
names the person's function and the lists follow the same rules.

The metrics on top show the number of ride offers to everyone (see
`docs/ride-offer-counts.md`). The number of people needing a ride or
interested in a van shows only to those who see that list; others see "—".

Admins also see "Informações pendentes" (who has no transport mode yet, as
on the overview) and a table with each participant's transport and every
option they marked ("precisa de carona, quer compartilhar Uber").

## My transport

`/trips/<slug>/travel` (layout 17) is the person's own form: "Sua ida" and
"Seu retorno" with date, period, origin and "Ofereço carona" for that leg;
"Preferências" with the transport mode and the choices that hold for the
whole trip (needing a ride, sharing an Uber, a van); "Seu contato" with
state, city and WhatsApp. The layout shows every preference per leg; only
the ride offer is stored per leg, so the others stay trip-wide. Offering on
either leg sets `offersRide`.
