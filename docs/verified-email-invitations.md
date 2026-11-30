# Verified email required to accept invitations

Joining a trip exposes the account to other members and makes it eligible for
charges, so `acceptInvitation` requires `User.emailVerifiedAt` to be set.

- Accounts are created only through Google sign-in, which sets
  `emailVerifiedAt` because Google completes sign-in only for verified
  addresses. In practice every account passes this check.
- The check still runs on the server (`requireVerifiedEmail`) before the
  single-use invitation is claimed, as a guard against accounts created any
  other way; a refused attempt does not consume the invitation.
- Existing members keep access to their trips; the rule applies only to new
  invitation redemptions.
