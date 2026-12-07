# Google sign-in

Login is **Google-only**. There are no passwords, no registration form, no
password reset and no verification emails. An account is created the first
time someone signs in with Google. `/register` redirects to `/login` (keeping a
safe invitation `callbackUrl`) so old links still work.

Without `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` the login page says login is
unavailable, so both must be set in every environment.

## Setup

1. In Google Cloud Console → *APIs & Services* → *Credentials*, create an
   **OAuth client ID** of type *Web application*.
2. Authorized JavaScript origin: the app origin (for example
   `https://viagens.example.com`, or `http://localhost:3000` locally).
3. Authorized redirect URI: `<AUTH_URL>/api/auth/callback/google`.
4. Configure the OAuth consent screen (app name, support email, scopes
   `openid`, `email`, `profile`). Publish it before inviting people outside
   the test-user list.
5. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in the deployment's secret
   manager (and in `.env` locally). `AUTH_URL` must match the public origin.

## Behavior

| Situation | Result |
| --- | --- |
| Google subject already known | Signs in to that account. |
| New Google identity, email not used locally | Creates an account with `emailVerifiedAt` set. |
| New Google identity, email belongs to an account without a Google identity | Refused. Accounts are **never taken over by email alone**. Only leftover pre-Google accounts can be in this state; fix them in the database. |
| Google did not verify the email | Refused. |
| Any other provider | Refused. |

Sessions are JWTs with a 7-day absolute expiry. Incrementing
`User.sessionVersion` revokes every session of that user.

Errors return to `/login?error=…` with a fixed set of messages; unknown codes
show a generic message.

## Browser tests

E2E tests cannot complete a real OAuth flow. `e2e/session.ts` creates a user
with a fake Google subject in the isolated `ec_viagens_e2e` database and sets
the same encrypted session cookie Auth.js issues, using the test-only
`AUTH_SECRET` from `e2e/auth-secret.ts`. The application has no test login
route. One test checks that **Continuar com Google** sends the browser to Google
with PKCE and the expected `redirect_uri`, using a placeholder OAuth client.

## Removed data

Migration `20261130180000_drop_legacy_auth` drops `User.passwordHash` and the
`PasswordResetToken`, `EmailVerificationToken` and `RateLimitBucket` tables.
It is destructive and was written when there were no real users. Existing
`User` rows are kept. Rows without a `googleSubject` can no longer sign in.
