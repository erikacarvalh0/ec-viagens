# Google sign-in

Google sign-in is optional. The **Entrar com Google** / **Cadastrar com Google**
buttons and the profile linking section appear only when both
`AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are set.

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
| Google subject already linked | Signs in to that account. |
| New Google identity, email not used locally | Creates an account with `emailVerifiedAt` set. |
| New Google identity, email already has a password account | Refused with a message to sign in with the password and link Google in **Meu perfil**. The account is **never linked silently by email**. |
| Google did not verify the email | Refused. |

Sessions are the same JWT sessions used by password logins: 7-day absolute
expiry and revocation through `sessionVersion`.

## Linking an existing account

A signed-in user can choose **Conectar Google** in **Meu perfil**. The server
sets a 10-minute, http-only intent cookie and starts OAuth. On the callback,
the Google subject is attached only if that cookie names the user of the
current session and the account has no Google identity yet. The Google email
does not need to match the account email, because the user has proven control
of both accounts.

**Desconectar Google** is available only to accounts that also have a
password, so Google-only accounts cannot lock themselves out.

Errors return to `/login?error=…` or `/settings/profile?google=…` with a
fixed set of messages; unknown codes show a generic message.
