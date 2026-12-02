# Trip archiving

Admins can archive and restore trips from the trip's page. Archiving asks
first in a dialog (layout 31); restoring doesn't, since nothing is lost.
Archiving sets a nullable `Trip.archivedAt` timestamp without deleting
payments, participants, invitations or private photos. All existing
trip permissions remain in force. The dashboard defaults to active
trips and offers a toggle to view archived trips.

Archived trips remain accessible by direct URL and retain existing
workflows; archiving is organizational, not a read-only lock.
A future enhancement may restrict modifications on archived trips.

Deploy: apply the Prisma schema change to PostgreSQL before deploying
the application. For existing databases, run the project's migration
workflow or `npx prisma db push` in development.

## Historical access is a permanent product requirement

Every participant retains access to every trip they belong to after
it is archived, including photos, their own payment history, travel
information and participant details. Archiving must never remove
TripMember records or revoke permissions. The dashboard history view
must include archived trips for both administrators and regular members.

Archived trips are intentionally not restricted to administrators:
role-based visibility still applies to financial and administrative
operations, just as it does for active trips.
