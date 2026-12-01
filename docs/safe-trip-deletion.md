# Safe trip deletion

Only trip administrators can delete a trip. The edit page requires
typing `EXCLUIR` (the button stays disabled until then) and a second
browser confirmation. The server action checks the confirmation again,
since it can be called without the form; its message is not reachable
from the page.

When the trip has photos or charges, the edit page shows why it cannot
be deleted (and, for charges, points to archiving) instead of the form.

Deletion runs in a serializable transaction and refuses trips with
any photos or financial charges. This avoids leaving private S3
objects orphaned or destroying Asaas payment records. Empty payment
plans, invitations, memberships and their dependent travel/title
records are removed by existing database cascades.

Trips containing financial history cannot be deleted with this
workflow; archive them instead (trip overview). Trips containing photos
must have those photos deleted first through the existing authorized
photo deletion flow.
