# Verified email required to accept invitations

Joining a trip exposes the account to other members and makes it eligible for
charges, so `acceptInvitation` requires `User.emailVerifiedAt` to be set.

- The check runs on the server (`requireVerifiedEmail`) before the
  single-use invitation is claimed, so an unverified attempt does not consume
  the invitation.
- The invitation page tells signed-in, unverified users to confirm their email
  (or resend the link from **Meu perfil**) and return to the invitation.
- Google sign-ins are created with `emailVerifiedAt` set, because Google only
  completes sign-in for verified addresses.
- Existing members keep access to their trips; the rule applies only to new
  invitation redemptions.

**Deployment requirement:** verification emails must be deliverable
(`RESEND_API_KEY`, `PASSWORD_RESET_FROM_EMAIL`, `APP_BASE_URL`). Accounts created
before email verification existed have `emailVerifiedAt = NULL` and must verify
once before accepting a new invitation.
