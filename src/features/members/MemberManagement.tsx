import Link from "next/link";

import { PageHeading } from "@/components/PageHeading";
import { Card } from "@/design-system";
import { ResponsibilityControls } from "@/features/responsibilities/ResponsibilityControls";
import { responsibilityLabels } from "@/features/responsibilities/schema";

import { InvitationControl } from "./InvitationControl";
import { InvitationList } from "./InvitationList";
import { RoleControl } from "./RoleControl";

type Member = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MEMBER";
  titles: Array<{
    title: "VAN_COORDINATOR" | "ORGANIZER";
    description: string;
  }>;
};

type MemberManagementProps = {
  tripId: string;
  tripSlug: string;
  tripName: string;
  isAdmin: boolean;
  /** Archived trips take no new participants. */
  archived: boolean;
  invitations: Array<{
    id: string;
    status: "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";
    expiresAt: string;
    createdAt: string;
    acceptedByName: string | null;
    url: string | null;
  }>;
  members: Member[];
};

export function MemberManagement({
  tripId,
  tripSlug,
  tripName,
  isAdmin,
  archived,
  invitations,
  members,
}: MemberManagementProps) {
  const adminCount = members.filter((member) => member.role === "ADMIN").length;

  return (
    <main className="members-page">
      <PageHeading title="Quem vai viver essa história." description={`${tripName} · ${isAdmin ? "Participantes, funções e convites." : "Participantes e funções."}`} />
      <p>
        {members.length} {members.length === 1 ? "participante" : "participantes"}
      </p>

      <Link href={`/trips/${tripSlug}/travel`}>Informações de viagem e caronas</Link>

      {isAdmin && !archived && <InvitationControl tripId={tripId} />}
      {isAdmin && archived && (
        <p>
          Esta viagem está arquivada e não recebe novas participantes. Para convidar alguém,
          restaure a viagem na <Link href={`/trips/${tripSlug}/overview`}>visão geral</Link>.
        </p>
      )}
      {isAdmin && <InvitationList tripId={tripId} invitations={invitations} />}

      <Card padding="lg">
        <h2>Grupo da viagem</h2>
        <ul className="member-list">
          {members.map((member) => (
            <li key={member.id}>
              <div>
                <strong>{member.name}</strong>
                <small>{member.email}</small>
                <span>{member.role === "ADMIN" ? "Administradora" : "Participante"}</span>
                {member.titles.map((entry) => (
                  <div className="responsibilities__public" key={entry.title}>
                    <strong>{responsibilityLabels[entry.title]}</strong>
                    {entry.description && <small>{entry.description}</small>}
                  </div>
                ))}
              </div>
              {isAdmin && (
                <div className="member-admin-controls">
                  <RoleControl
                    memberId={member.id}
                    role={member.role}
                    tripId={tripId}
                    lastAdmin={member.role === "ADMIN" && adminCount === 1}
                  />
                  <ResponsibilityControls
                    memberId={member.id}
                    titles={member.titles}
                    tripId={tripId}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
