# EC Viagens design system

The components and tokens in this directory follow the Figma file
**ec-viagens**, page "Design system": the variable collections
"EC · Primitivos" and "EC · Semânticos", the text styles and the `EC/*`
components, with the rules in its specification block ("EC Viagens ·
Biblioteca e especificações"). Screens follow the page "Novos layouts".

It started as a snapshot of the React primitives from
[erikacarvalho-ds](https://github.com/erikacarvalh0/erikacarvalho-ds/tree/915106759794f25d7f0751bdfd16ea2e55454623/packages/react)
and no longer tracks it: change the Figma file first, then this directory.

The layouts are a visual reference. Where a layout describes behavior the app
doesn't have, or lacks one it has (Asaas disabled, WhatsApp reminders, the
gallery unavailable), the app's current behavior stays.

## Tokens

`styles.css` defines every color, radius and the font as `--ec-*` custom
properties. Use them instead of literal values. The root layout loads Inter
with `next/font` into `--ec-font-inter`.

## Components

Import them from `@/design-system`.

- **Button** — `variant`: `primary` (the main action of a form or screen),
  `secondary` (alternatives), `ghost` (low emphasis), `danger` (destructive);
  `size`: `sm`, `md` (44px, the default) or `lg`; `loading` disables it while
  keeping its colors. It accepts every native `<button>` attribute.
- **Card** — `padding`: `sm` (16), `md` (20) or `lg` (24, with the 14px
  radius of forms and dialogs).
- **Input**, **Select** — 44px controls; `aria-invalid` (or Input's
  `invalid`) shows the error border.
- **Checkbox** — the box and its label; input attributes go to the
  `<input>`.
- **Badge** — a state label. `tone`: `brand`, `neutral`, `success`,
  `warning`, `error`. Always with text, never as an action.
- **Notice** — persistent context or feedback, with an optional `title`.
  `tone`: `info`, `warning`, `success`, `error`.

A raw `<button>` is only allowed when the element is deliberately not a
design-system button and has its own class: the sidebar controls
(`AppShell`, which also has the account menu's "Sair" and the phone
"Menu" toggle), the dashed "Criar nova viagem" card (`.new-trip-card`) and the
Google-branded sign-in button (`.auth-google__button`).

An abstraction joins this directory once it has two uses in the app.
