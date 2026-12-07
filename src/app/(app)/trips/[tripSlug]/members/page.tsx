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
  const isAdmin = membership.role === "ADMIN";

  const [members, openInvitations] = await Promise.all([
    prisma.tripMember.findMany({
      where: { tripId },
      include: { user: true, titles: true },
      orderBy: { user: { name: "asc" } },
    }),
    isAdmin
      ? prisma.invitation.count({ where: { tripId, status: "PENDING", expiresAt: { gt: new Date() } } })
      : Promise.resolve(0),
  ]);

  // Titles show to the titled person, to admins and to whoever has a title.
  const viewerHasTitle = members.some((member) => member.id === membership.id && member.titles.length > 0);
  const seesTitlesOf = (memberId: string) => isAdmin || viewerHasTitle || memberId === membership.id;

  return (
    <MemberManagement
      isAdmin={isAdmin}
      archived={Boolean(membership.trip.archivedAt)}
      openInvitations={openInvitations}
      members={members.map((member) => ({
        id: member.id,
        name: member.user.name,
        email: member.user.email,
        role: member.role,
        titlesVisible: seesTitlesOf(member.id),
        titles: (seesTitlesOf(member.id) ? member.titles : []).map((entry) => ({
          title: entry.title,
          description: entry.description ?? "",
        })),
      }))}
      tripId={tripId}
      tripSlug={tripSlug}
      tripName={membership.trip.name}
      locationName={membership.trip.locationName ?? ""}
    />
  );
}
