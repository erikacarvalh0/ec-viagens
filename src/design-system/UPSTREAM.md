# Erika Carvalho Design System (React v2)

This directory is a source snapshot of the typed React primitives from:
https://github.com/erikacarvalh0/erikacarvalho-ds/tree/915106759794f25d7f0751bdfd16ea2e55454623/packages/react

Upstream revision: `915106759794f25d7f0751bdfd16ea2e55454623`.

The `@erikacarvalho/react` package is not published yet. Until a reliable package
distribution is available, its public component APIs and CSS tokens are vendored
here with human-readable formatting. Do not treat this as an independently
published package or silently diverge from the upstream design system.

To update, compare the upstream `packages/react/src` primitives and styles,
then migrate intentionally. Replace the local snapshot with the published package
once available. The original repository was not modified.

## Usage rules in this app

- **Buttons:** every action button imports `Button` from `@/design-system`
  (`variant`: `primary` for the main action of a form or screen, `secondary`
  for alternative actions, `ghost` for low-emphasis actions; `size`: `sm`,
  `md`, `lg`). It accepts every native `<button>` attribute, forwards refs and
  works in Server Components.
- A raw `<button>` is only allowed when the element is deliberately not a
  design-system button and has its own class: the sidebar navigation tabs
  (`AppShell`), the dashed "Criar nova viagem" card (`.new-trip-card`) and the
  Google-branded sign-in button (`.auth-google__button`).
- Feature code never imports `@erikacarvalho/react` (ECDS v1) directly. Its
  `Button` injects a global CSS reset, Nunito font and lowercase labels into
  `<head>` at runtime and only supports a subset of native attributes, so the
  former `EcdsButton` adapter rendered two different looks depending on the
  props passed. Migrating to ECDS v1 should happen inside
  `primitives/Button.tsx`, in one intentional change, once the upstream button
  supports native attributes and ships without global styles.
- `Card`, `Input` and `Select` also come from `@/design-system`.
