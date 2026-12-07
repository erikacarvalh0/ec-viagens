# Safe trip deletion

Only trip administrators can delete a trip, from "Excluir viagem" on the
edit page (and on an archived trip's page). It opens a dialog that
requires typing `EXCLUIR` (the button stays disabled until then). The
server action checks the confirmation again, since it can be called
without the form; its message is not reachable from the page.

When the trip has photos or charges, the dialog says why it cannot be
deleted instead ("Exclusão indisponível", layout 32): for charges it offers
"Arquivar em vez disso" (unless already archived), for photos only a link
to the gallery. The page counts them with the same rules the action
checks again (`src/features/trips/deletion-blockers.ts`).

Deletion runs in a serializable transaction and refuses trips with
any photos or financial charges. This avoids leaving private S3
objects orphaned or destroying Asaas payment records. Empty payment
plans, invitations, memberships and their dependent travel/title
records are removed by existing database cascades.

Trips containing financial history cannot be deleted with this
workflow; archive them instead (trip overview). Trips containing photos
must have those photos deleted first through the existing authorized
photo deletion flow.
