# Invitation management

Trip administrators manage invitations at `/trips/<slug>/members/invitations`
("Convidar pessoa" and "Ver convites" on the participants page, layout 14):
they generate an individual link, which appears ready to copy or send by
WhatsApp, and see every invitation with its creation date, validity, state
and who accepted it, revoking pending ones and renewing expired ones. Revocation is trip-scoped and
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
invitations accepted before this was kept). A shared link keeps everyone
who joined through it (`InvitationAcceptance`): its "Aceito por" column
opens a dialog with each name, e-mail and date. Uses from before that list
existed are counted but not named.

Someone already in the trip who opens an individual invitation does not
use it up: the invitation is revoked, so the admins see it was not needed.

A link that cannot be used (unknown, accepted, revoked or expired) opens
the same "Este convite não está mais disponível" page, with a "Voltar ao
início" button, so it reveals nothing about which case it was. The layouts'
separate expired (29) and revoked (30) screens are folded into that page
for this reason. A valid link to an archived trip says the trip no longer
accepts participants.

Archived trips show no "Gerar convite individual". The trip's only admin
cannot stop being one (the role field in "Gerenciar acesso" is disabled;
the server refuses it too).

The layouts' WhatsApp-bound invitations (a number per invite) aren't
implemented: invitations stay links, so the list has no person or number
for pending ones.

Archiving a trip does not remove memberships or prevent participants
from accessing their historical trips.
