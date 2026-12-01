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
        select: { id: true, status: true, expiresAt: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <MemberManagement
      isAdmin={membership.role === "ADMIN"}
      archived={Boolean(membership.trip.archivedAt)}
      invitations={invitations.map((invitation) => ({
        id: invitation.id,
        status: invitation.status,
        expiresAt: invitation.expiresAt.toISOString(),
        createdAt: invitation.createdAt.toISOString(),
      }))}
      members={members.map((member) => ({
        id: member.id,
        name: member.user.name,
        email: member.user.email,
        role: member.role,
        titles: member.titles.map((entry) => ({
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
