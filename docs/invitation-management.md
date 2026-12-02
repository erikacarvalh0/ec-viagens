# Invitation management

Trip administrators can view all invitation statuses and revoke pending
invites from the member management page. Revocation is trip-scoped and
permission-checked server-side. Used and revoked links cannot be
reused; expired links are labeled according to their expiry time.

Invitation tokens are never stored in plaintext. The database keeps the
token's SHA-256 hash, to find an invitation from its link, and the token
encrypted with AES-256-GCM under a key derived from `AUTH_SECRET`
(`src/features/members/invitation-link.ts`). Admins can therefore copy a
pending, unexpired link again ("Mostrar link"). A copy of the database
alone reveals no link; with `AUTH_SECRET` one could already forge
sessions. Links created before this, or after `AUTH_SECRET` changes,
cannot be shown again: generate a new invitation. The single-use behavior
and seven-day validity are unchanged.

An accepted invitation names who accepted it (`acceptedById`; unknown for
invitations accepted before this was kept).

A link that cannot be used (unknown, accepted, revoked or expired) opens
the same "Este convite não está mais disponível" page, with a "Voltar ao
início" button, so it reveals nothing about which case it was. The layouts'
separate expired (29) and revoked (30) screens are folded into that page
for this reason. A valid link to an archived trip says the trip no longer
accepts participants.

A valid link shows "Você está na lista!" with "Continuar com Google" to
someone signed out (layout 27), and "Falta pouco para fazer parte." with the
trip's place, dates, the link's expiry and "Aceitar convite" to someone
signed in (layout 28). Both use the login page's layout (26).

Archived trips show no "Gerar link de convite". The trip's only admin
cannot remove her own admin role (the button is disabled; the server
refuses it too).

Archiving a trip does not remove memberships or prevent participants
from accessing their historical trips.
