# Trip lists

`/trips` (layout 04) and `/history` (layout 10) list the user's trips as cards (EC/TripCard), with
the same search by name or destination and sort by departure date as before.

## Cards

- The **next trip**, the active trip starting soonest from today (Brazil's
  calendar date), comes first on the dark card, labeled "SUA PRÓXIMA VIAGEM",
  with the days left ("Faltam 52 dias. Já está chegando!").
- Other active trips are labeled "EM PLANEJAMENTO", with "Mais um encontro
  para a memória.".
- Archived trips show when they happened ("JULHO DE 2026", or the month they
  were archived when they have no dates) and open as "Ver histórico".
- The badge is the user's role in that trip: Administradora, Responsável (a
  member with a title) or Participante. Missing details read "Destino a
  definir" and "Datas a definir".
- The place is the free-text "Destino" (a farm's name, for example) followed
  by the optional city and state chosen from lists, as in the profile:
  "Sítio das Pedras · Ibiúna, SP".
- An active trip with a WhatsApp group link (`https://chat.whatsapp.com/...`)
  shows "Grupo" in the footer, which opens the group instead of the trip.
  The trip's page links to it too: "Grupo no WhatsApp" for admins, "Entrar
  no grupo do WhatsApp" under "Onde vamos nos encontrar" for everyone else.
- The whole card opens the trip's overview. The trip pickers (layouts 11, 16,
  19) use the same card with their own action.

When the user administers some active trips and takes part in others, a note
names them and says each trip has its own permissions.

## First visit and the new-trip dialog

Without active trips, `/trips` and the overview (`docs/overview.md`) show the first-visit state
(layout 05) with "Criar primeira viagem". "Nova viagem" opens the dialog of
layout 06: name (required), departure and return dates, destination,
address and map link. The address (`Trip.address`, up to 200 characters) is
also on the edit page, which shares the form's fields. The dialog is the
native `<dialog>`: Esc or a click outside closes it and the focus returns to
the button that opened it.

The rules in `src/features/trips/trip-card.ts` are unit-tested in
`trip-card.test.ts`.
