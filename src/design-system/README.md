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

`styles.css` defines every color, radius, the popover shadow
(`--ec-shadow-popover`) and the font as `--ec-*` custom properties. Use them
instead of literal values; the app's partials have no token names of their own. The root layout loads Inter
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
- **Notice** — persistent context or feedback, with an optional `title`. Its children sit in one block (`.ec-notice__body`), so text and inline links flow as a paragraph.
  `tone`: `info`, `warning`, `success`, `error`.
- **TripCard** — a trip with the user's role, destination, dates, people,
  one supporting line and one action link; the whole card follows the link.
  An optional `groupUrl` adds a "Grupo" link above it (the WhatsApp group).
  `variant`: `primary` (only the next trip, on the dark background),
  `secondary` (other active trips), `archived` (the history). The trip lists
  fill it with `tripCardProps` (`src/features/trips/trip-card.ts`). On the
  trip's own page it can go without `href`, as a plain summary.
- **Loader** — a map pin hopping over its shadow, with three dots and a
  label (`role="status"`, "Carregando..." by default). It fades in after
  200 ms so quick navigations show nothing, and stays still with reduced
  motion. The signed-in shell shows it over the content area while a page
  opens another (`NavigationLoader`, not `loading.tsx`, so pages keep their
  404 and redirect statuses); the login and invitation pages show it beside
  the brand panel.
- **Toast** — the result of saving, floating at the bottom center with the
  success or error Notice look (`role="status"` / `role="alert"`). Shown
  through `useToast()` / `FormFeedback` (`src/components`), for 2 s (paused
  while the pointer is on it). With a modal open it is placed inside the
  dialog, the only part of the page that is not inert then.
- **EmptyState** — a centered card for a list with nothing yet: `title`,
  `description` and usually one primary Button as `action`.
- **Metric** — one number with its `label`, `icon` and a `detail` that
  gives it context ("Encontrão 2027 · 60% do previsto").
- **SectionHeading** — a section's `title` (h2) with an optional `action`
  link ("Ver todas").
- **AttentionCard** — EC/Attention: what needs the person's attention, each
  item with an icon, a line and the link where to act; `empty` when nothing.
  Its `.ec-panel` frame also holds the overview's finance cards.
- **LinkButton** — a `next/link` that looks like a Button, for actions that
  go to another page ("Minhas viagens").
- **Dialog** — a modal on the native `<dialog>`, controlled by `open` and
  `onClose`. The browser keeps focus inside and returns it to what opened
  it; Esc and a click on the backdrop call `onClose`; the page behind it
  doesn't scroll. `title` names it; `description` is optional. Its buttons
  go in `.ec-dialog__actions`: Cancelar first, the main action next.
- **Tabs** — EC/Tab: links between pages of one place ("Visão da viagem",
  "Participantes"…). Each tab is its own page, so the current one has
  `aria-current="page"` rather than a tab role.
- **Table** — EC/TableHeader + EC/TableRow: a native table with a
  screen-reader `caption`, `columns` (`align: "end"`, `strong`, `muted`)
  and `rows`. `hideHeader` keeps the header for screen readers only
  (EC/ParticipantRow). Below 768px each row becomes a card, each cell
  labeled with its column; an empty cell is left out.

A raw `<button>` is only allowed when the element is deliberately not a
design-system button and has its own class: "Gerenciar acesso" in the
participants table (`.member-access__open`, a link-looking button), "Detalhes" in the
charges table (`.charge-dialog__open`, the same kind), the sidebar controls
(`AppShell`, which also has the account menu's "Sair" and the phone
"Menu" toggle) and the Google-branded sign-in button (`.auth-google__button`).

An abstraction joins this directory once it has two uses in the app.
