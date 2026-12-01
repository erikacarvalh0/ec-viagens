import { invitationUrl, openToken } from "@/features/members/invitation-link";
import { MemberManagement } from "@/features/members/MemberManagement";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { prisma } from "@/lib/prisma";

type PageProps = {
  params: Promise<{ tripSlug: string }>;
};

export default async function TripMembersPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug);
  const tripId = membership.trip.id;

  const members = await prisma.tripMember.findMany({
    where: { tripId },
    include: { user: true, titles: true },
    orderBy: { user: { name: "asc" } },
  });

  const invitations = membership.role === "ADMIN"
    ? await prisma.invitation.findMany({
        where: { tripId },
        select: {
          id: true,
          status: true,
          expiresAt: true,
          createdAt: true,
          tokenCiphertext: true,
          acceptedBy: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const now = new Date();
  // A pending link can be copied again while it is valid.
  const pendingUrl = (invitation: (typeof invitations)[number]) => {
    if (invitation.status !== "PENDING" || invitation.expiresAt <= now) return null;
    const token = openToken(invitation.tokenCiphertext);
    return token ? invitationUrl(token) : null;
  };

  // Titles show to the titled person, to admins and to whoever has a title.
  const viewerHasTitle = members.some((member) => member.id === membership.id && member.titles.length > 0);
  const seesTitlesOf = (memberId: string) =>
    membership.role === "ADMIN" || viewerHasTitle || memberId === membership.id;

  return (
    <MemberManagement
      isAdmin={membership.role === "ADMIN"}
      archived={Boolean(membership.trip.archivedAt)}
      invitations={invitations.map((invitation) => ({
        id: invitation.id,
        status: invitation.status,
        expiresAt: invitation.expiresAt.toISOString(),
        createdAt: invitation.createdAt.toISOString(),
        acceptedByName: invitation.acceptedBy?.name ?? null,
        url: pendingUrl(invitation),
      }))}
      members={members.map((member) => ({
        id: member.id,
        name: member.user.name,
        email: member.user.email,
        role: member.role,
        titles: (seesTitlesOf(member.id) ? member.titles : []).map((entry) => ({
          title: entry.title,
          description: entry.description ?? "",
        })),
      }))}
      tripId={tripId}
      tripSlug={tripSlug}
      tripName={membership.trip.name}
    />
  );
}
