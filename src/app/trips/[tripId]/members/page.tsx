import { MemberManagement } from "@/features/members/MemberManagement";
import { getTripMemberOrNotFound } from "@/features/members/permissions";
import { prisma } from "@/lib/prisma";

type PageProps = {
  params: Promise<{ tripId: string }>;
};

export default async function TripMembersPage({ params }: PageProps) {
  const { tripId } = await params;
  const membership = await getTripMemberOrNotFound(tripId);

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
      tripName={membership.trip.name}
    />
  );
}
