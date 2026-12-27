import { ClipboardList, Link2, Users } from "lucide-react";

import { MetricRow } from "@/components/MetricRow";
import { PageHeading } from "@/components/PageHeading";
import { LinkButton, Notice, SectionHeading, Table, type TableColumn } from "@/design-system";
import { responsibilityAreas } from "@/features/responsibilities/schema";
import { tripPath } from "@/features/trips/path";

import { AccessDialog, type AccessMember } from "./AccessDialog";

export type GroupMember = AccessMember & {
  email: string;
  /** False when the viewer may not see this member's functions (they show as "—"). */
  titlesVisible: boolean;
};

type MemberManagementProps = {
  tripId: string;
  tripSlug: string;
  tripName: string;
  locationName: string;
  isAdmin: boolean;
  /** Archived trips take no new participants. */
  archived: boolean;
  /** Pending invitations still valid. */
  openInvitations: number;
  members: GroupMember[];
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function functionText(member: GroupMember) {
  if (!member.titlesVisible) return "—";
  if (member.titles.length === 0) return "Sem função atribuída";
  return (
    <span className="group-page__functions">
      {member.titles.map((entry) => (
        <span key={entry.title}>
          {responsibilityAreas[entry.title]}
          {entry.description && <small>{entry.description}</small>}
        </span>
      ))}
    </span>
  );
}

/** The trip's group (layouts 12 and 13): admins also manage access and invitations. */
export function MemberManagement({
  tripId, tripSlug, tripName, locationName, isAdmin, archived, openInvitations, members,
}: MemberManagementProps) {
  const adminCount = members.filter((member) => member.role === "ADMIN").length;
  const invitationsHref = tripPath(tripSlug, "members/invitations");
  const withTitles = members.filter((member) => member.titles.length > 0);
  const areas = [...new Set(withTitles.flatMap((member) => member.titles.map((entry) => entry.title)))]
    .map((title) => responsibilityAreas[title].toLowerCase());

  const columns: TableColumn[] = [
    { label: "Nome", strong: true },
    { label: "Papel" },
    { label: "Função" },
    isAdmin ? { label: "Ação", align: "end" } : { label: "E-mail", muted: true },
  ];

  return (
    <main className="members-page group-page">
      <PageHeading
        title="Quem vai viver essa história."
        description={[tripName, count(members.length, "participante", "participantes"), locationName].filter(Boolean).join(" · ")}
        action={isAdmin && !archived ? <LinkButton href={invitationsHref}>Criar convite</LinkButton> : undefined}
      />
      {isAdmin && (
        <MetricRow items={[
          { icon: Users, label: "Participantes", value: count(members.length, "pessoa", "pessoas"), detail: "Vinculadas à viagem" },
          { icon: Link2, label: "Convites em aberto", value: count(openInvitations, "convite", "convites"),
            detail: archived ? "Viagem arquivada: sem novos convites" : "Aguardam aceite individual" },
          { icon: ClipboardList, label: "Responsabilidades", value: count(withTitles.length, "pessoa", "pessoas"),
            detail: areas.length ? areas.join(" e ").replace(/^./, (c) => c.toUpperCase()) : "Nenhuma função atribuída" },
        ]} />
      )}
      {isAdmin && archived && (
        <Notice tone="warning">Esta viagem está arquivada e não recebe novas participantes. Restaure a viagem para convidar alguém.</Notice>
      )}
      <section className="group-page__list" aria-labelledby="group-heading">
        <SectionHeading id="group-heading" title={`Grupo do ${tripName}`} action={isAdmin ? { label: "Ver convites", href: invitationsHref } : undefined} />
        <Table
          caption={`Participantes do ${tripName}`}
          hideHeader
          columns={columns}
          rows={members.map((member) => ({
            key: member.id,
            cells: [
              member.name,
              member.role === "ADMIN" ? "Administradora" : "Participante",
              functionText(member),
              isAdmin
                ? <AccessDialog tripId={tripId} tripName={tripName} member={member} lastAdmin={member.role === "ADMIN" && adminCount === 1} />
                : member.email,
            ],
          }))}
        />
      </section>
      {!isAdmin && (
        <Notice title="Participar e colaborar">
          As funções ajudam na organização. Apenas administradores gerenciam convites, acessos e responsabilidades.
        </Notice>
      )}
    </main>
  );
}
