import { PageHeading } from "@/components/PageHeading";
import { defaultInvitationDate } from "@/features/members/invitation-options";
import { InvitationBoard } from "@/features/members/InvitationBoard";
import { invitationUrl, openToken } from "@/features/members/invitation-link";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ tripSlug: string }> };

/** Individual invitations (layout 14), for the trip's admins. */
export default async function TripInvitationsPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const membership = await getTripMemberBySlugOrNotFound(tripSlug, { adminOnly: true });
  const tripId = membership.trip.id;
  const invitations = await prisma.invitation.findMany({
    where: { tripId },
    select: {
      id: true, shared: true, maxUses: true, useCount: true, status: true, expiresAt: true, createdAt: true, tokenCiphertext: true,
      acceptedBy: { select: { name: true } },
      acceptances: {
        select: { acceptedAt: true, user: { select: { name: true, email: true } } },
        orderBy: { acceptedAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  const now = new Date();
  // A pending link can be copied again while it is valid.
  const pendingUrl = (invitation: (typeof invitations)[number]) => {
    if (invitation.status !== "PENDING" || invitation.expiresAt <= now) return null;
    const token = openToken(invitation.tokenCiphertext);
    return token ? invitationUrl(token) : null;
  };

  return (
    <main className="members-page group-page">
      <PageHeading title="Convites" description={`${membership.trip.name} · Convites individuais e compartilháveis.`} />
      <InvitationBoard
        tripId={tripId}
        defaultExpiry={defaultInvitationDate(now)}
        archived={Boolean(membership.trip.archivedAt)}
        invitations={invitations.map((invitation) => ({
          id: invitation.id,
          shared: invitation.shared,
          maxUses: invitation.maxUses,
          useCount: invitation.useCount,
          status: invitation.status,
          expiresAt: invitation.expiresAt.toISOString(),
          createdAt: invitation.createdAt.toISOString(),
          acceptedByName: invitation.acceptedBy?.name ?? null,
          acceptances: invitation.acceptances.map(({ acceptedAt, user }) => ({
            name: user.name ?? user.email,
            email: user.email,
            acceptedAt: acceptedAt.toISOString(),
          })),
          url: pendingUrl(invitation),
        }))}
      />
    </main>
  );
}
