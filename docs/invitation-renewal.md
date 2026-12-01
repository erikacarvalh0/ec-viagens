# Expired invitation renewal

Trip administrators can generate a replacement link for a pending invitation
whose seven-day validity has expired. The original invitation is marked EXPIRED
and the new one has a fresh seven-day validity period. Both operations happen
in one transaction. Already accepted or revoked invitations cannot be renewed.

The new token is stored like any invitation's (hash plus encrypted copy, see
`docs/invitation-management.md`), so its link can be copied again while
pending.

Regular members cannot generate or renew invitations. Renewal never removes
trip memberships or access to archived trips.
