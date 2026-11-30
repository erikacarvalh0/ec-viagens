# Login rate limiting

Credential logins are throttled in `authorize` (`src/lib/auth.ts`), so the limit
applies to both the login form and direct posts to the Auth.js callback.

| Rule | Limit | Window |
| --- | --- | --- |
| Per normalized email | 10 attempts | 15 minutes |
| Per client IP | 50 attempts | 15 minutes |

- Attempts are counted **before** the user lookup and scrypt, so blocked
  requests cost one database round-trip and no CPU-heavy hashing.
- A successful login clears the email counter; the IP counter is kept.
- Counters live in the `RateLimitBucket` table (atomic `INSERT … ON CONFLICT`
  fixed windows), so they hold across serverless instances. Keys are SHA-256
  hashes; raw emails and IPs are never stored.
- When limited, the form says to wait 15 minutes. The response is the same
  whether or not the account exists.
- The client IP comes from `x-real-ip`, falling back to the first
  `x-forwarded-for` entry. The hosting platform must overwrite these headers
  (Vercel does). If it does not, the IP rule can be bypassed, but the
  per-email rule still applies.

Trade-off: the per-email rule lets someone temporarily block logins to a known
email (at most 15 minutes at a time). Raise `LOGIN_EMAIL_RULE` in
`src/features/auth/login-rate-limit.ts` if that becomes a problem.

Expired buckets are reset on the next hit for the same key. Rows for keys that
never return can be pruned with
`DELETE FROM "RateLimitBucket" WHERE "windowStart" < now() - interval '1 day'`.
