# Ride lists

The travel page lists who offers a ride, who needs one, who wants to share
an Uber and who is interested in a van (`getCoordinationGroups` in
`src/features/travel/coordination.ts`).

| List | Shown in full to |
| --- | --- |
| Oferecem carona | admins and whoever needs a ride |
| Precisam de carona | admins and whoever offers a ride |
| Compartilhar Uber | admins and whoever wants to share an Uber |
| Interessadas em van | admins and whoever is interested in a van |

Everyone else sees only themselves in a list they belong to, marked
"(você)", with a note on who sees the whole list. So a choice shows on the
page as soon as it is saved, without revealing other participants' choices
to people they do not concern.

The admins' summary shows each participant's transport and every option
they marked ("precisa de carona, quer compartilhar Uber").
