# Participants page

`/trips/<slug>/members` lists the trip's group (layouts 12 and 13) for its
members.

- Everyone sees each member's name, role and function. Functions follow
  the existing rule: they show to the titled person, to admins and to
  whoever has a title; otherwise the column shows "—" (not "Sem função
  atribuída", which would claim something the viewer can't see). A
  function's description shows under it.
- Participants see each member's e-mail in the last column, as the page
  already showed. The layout's city isn't shown: the group never saw
  members' cities on this page.
- Admins see the metrics (people, open invitations, people with a
  function), "Convidar pessoa" and "Ver convites" (the invitations page,
  `docs/invitation-management.md`) and "Gerenciar acesso" on each row.

"Gerenciar acesso" opens "Acesso e responsabilidade" (layout 15): the role
(Participante or Administradora) and one function with its description.
Saving calls the same actions as before (`updateMemberRole`,
`assignResponsibility`, `removeResponsibility`), only for what changed. A
member may hold both functions; the dialog then warns that choosing
another one keeps only the chosen, and saving only a role keeps both.
