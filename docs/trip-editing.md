# Editing trips

Trip administrators can edit the name, optional dates, location and
HTTPS map link at `/trips/:tripSlug/edit`. The server action validates
the same schema used for creation and requires administrator membership.
The edit page also checks permissions server-side. Saving returns to the
trip's page, which confirms with "Viagem atualizada."; Cancelar returns
without saving.

Deletion is intentionally not included here: trips can have Asaas
charges and private S3 photos, so deleting only the database record
would leave external resources orphaned. A separate deletion workflow
must define external cleanup, financial retention and safe confirmation.

## Trip addresses

Trip pages live at `/trips/<slug>/...`, where the slug comes from the trip name
(`src/features/trips/slug.ts`): no accents, lowercase, words joined by `-`, at
most 60 characters, and `-2`, `-3`… when another trip already uses it. Renaming
a trip changes its slug, and saving moves to the new address. Old addresses
are not redirected: they show the trip not-found page, which lists the user's
own trips (and nothing about the requested one). Server actions and the photo
API keep using the trip ID.
