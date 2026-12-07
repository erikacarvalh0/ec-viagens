# Member profile

Authenticated members can edit their own name, city, state and
WhatsApp number at `/settings/profile` (layout 24). The Google account's
e-mail shows in a disabled field and is not editable in this flow. A second
card links to the communication preferences (layout 25, e-mail reminders
only) and signs out. The server action always derives the user
ID from the authenticated session, not from client input.

The state is chosen from a list, then the city by searching that state's
cities (`CityField`, a WAI-ARIA combobox): the search ignores case,
accents and punctuation and lists the exact name, then names that start
with the text, then names that contain it; with nothing typed it lists
every city, capital first. Arrow keys, Enter, Tab or a click choose a
city, and a name typed in full is matched when leaving the field. The
cities come from `/api/locations/<UF>`, built statically from
`src/features/profile/brazil-cities.json`. The state is
saved as its UF (`SP`) and the city with its official name; the server
rejects a city outside the chosen state. Values typed by hand before the
lists (`sp`, `sao paulo`) are matched to the lists when the form opens;
values that match nothing come up blank. The travel form
(`/trips/<slug>/travel`) uses the same fields.

To update the data, run `node scripts/generate-brazil-locations.mjs`
(change its pinned commit first to pick up new municipalities).

WhatsApp numbers use 10–15 digits (including country code as
applicable). The field starts with Brazil's 55 and, while nothing past
the DDI and DDD has been typed, takes the DDD of the chosen city; a
number already typed is never changed. The prefix alone is saved as no
number. The number is a contact for the trip group only: payment
reminders go by e-mail (see `docs/payment-reminders.md`). Optional
fields may be cleared. Duplicate WhatsApp values are rejected by
the database unique constraint and return a generic safe error.

Updating a profile does not change trip memberships or historical
access. The notification consent setting is managed separately.
