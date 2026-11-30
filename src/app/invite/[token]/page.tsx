import Link from "next/link";
import { notFound } from "next/navigation";

import { Card } from "@/design-system";
import { AcceptInvitation } from "@/features/members/AcceptInvitation";
import { loginHref } from "@/features/auth/redirects";
import { getInvitation } from "@/features/members/invitations";
import { auth } from "@/lib/auth";

type PageProps = {
  params: Promise<{ token: string }>;
};

export default async function InvitationPage({ params }: PageProps) {
  const { token } = await params;
  const invitation = await getInvitation(token);

  if (
    !invitation ||
    invitation.status !== "PENDING" ||
    invitation.expiresAt <= new Date()
  ) {
    notFound();
  }

  const session = await auth();
  const userId = session?.user?.id;

  return (
    <main className="auth-page">
      <Card className="auth-card" padding="lg">
        <p className="eyebrow">CONVITE ESPECIAL</p>
        <h1>Você foi convidada ♡</h1>
        <p>Participe da viagem {invitation.trip.name}.</p>

        {userId ? (
          <AcceptInvitation token={token} />
        ) : (
          <p>
            <Link href={loginHref(`/invite/${token}`)}>Entre com sua conta Google</Link>{" "}
            para aceitar o convite. Se for sua primeira vez, a conta é criada na hora.
          </p>
        )}
      </Card>
    </main>
  );
}
