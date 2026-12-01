# App shell and navigation

Every signed-in page (`src/app/(app)`) renders inside `AppShell`: the sidebar
menu, the top bar and the content area, following EC/Sidebar, EC/Topbar and
EC/PageHeading in the Figma file. The route group doesn't change any URL.

## Menu

| Item | Outside a trip | Inside a trip (`/trips/<slug>/…`) |
|---|---|---|
| Visão geral | `/dashboard` | `/dashboard` |
| Viagens | `/trips` | `/trips` (the trip's overview and edit pages mark it current) |
| Participantes / Meu grupo | `/participants`, which asks which trip | `/trips/<slug>/members` |
| Pagamentos / Meus pagamentos | `/payments`, which asks which trip | `/trips/<slug>/payments` |
| Transporte | `/transport`, which asks which trip | `/trips/<slug>/travel` |
| Galeria (when enabled) | `/gallery`, which asks which trip | `/trips/<slug>/photos` |
| Histórico de viagens | `/history` | `/history` (an archived trip's pages mark it current) |

The pickers list the user's active trips only. Archived trips are reached from
the history.

## Role in the trip

The role is per trip, so it only shows inside one, in the top bar badge, the
menu labels and the note at the bottom of the menu:

- **Admin**: an administrator of the trip.
- **Responsável**: a participant holding a title (organization or van
  coordination). A title grants no admin permission.
- **Participante**: any other member. Responsáveis and participantes see
  "Meu grupo" and "Meus pagamentos".

A trip the user isn't in shows no context at all, so the shell reveals nothing
about it.

## Top bar

The breadcrumb is "Meu espaço / <page>" (or "Minha conta / <page>" for
settings) outside a trip, and "<trip> / <page>" inside one. The account menu
holds Meu perfil, Preferências de comunicação and Sair.

Below 768px the menu folds into a bar with a "Menu" button.
