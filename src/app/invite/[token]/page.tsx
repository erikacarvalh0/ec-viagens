import Link from "next/link";
import type { ReactNode } from "react";

import { Card } from "@/design-system";
import { GoogleSignInButton } from "@/features/auth/GoogleSignInButton";
import { loginHref } from "@/features/auth/redirects";
import { AcceptInvitation } from "@/features/members/AcceptInvitation";
import { getInvitation } from "@/features/members/invitations";
import { auth } from "@/lib/auth";

type PageProps = {
  params: Promise<{ token: string }>;
};

/** A card for an invitation that cannot be accepted, with a way forward. */
function InvitationNotice({ eyebrow, title, signedIn, children }: {
  eyebrow: string;
  title: string;
  signedIn: boolean;
  children: ReactNode;
}) {
  return (
    <main className="auth-page">
      <Card className="auth-card" padding="lg">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {children}
        {signedIn
          ? <p><Link href="/dashboard">Ir para minhas viagens</Link></p>
          : <GoogleSignInButton callbackUrl="/dashboard" label="Entrar com Google" />}
      </Card>
    </main>
  );
}

export default async function InvitationPage({ params }: PageProps) {
  const { token } = await params;
  const [invitation, session] = await Promise.all([getInvitation(token), auth()]);
  const userId = session?.user?.id;

  // The same page for unknown, used, revoked and expired links: it reveals
  // nothing about which one it was.
  if (!invitation || invitation.status !== "PENDING" || invitation.expiresAt <= new Date()) {
    return (
      <InvitationNotice eyebrow="CONVITE INDISPONÍVEL" title="Este convite não está mais disponível" signedIn={Boolean(userId)}>
        <p>O link pode já ter sido usado, ter expirado ou ter sido cancelado. Peça um novo link às administradoras da viagem.</p>
        <p>Você também pode criar a sua própria viagem e convidar quem quiser.</p>
      </InvitationNotice>
    );
  }

  if (invitation.trip.archivedAt) {
    return (
      <InvitationNotice eyebrow="VIAGEM ARQUIVADA" title="Esta viagem foi arquivada" signedIn={Boolean(userId)}>
        <p>A viagem {invitation.trip.name} não aceita novas participantes. Se precisa entrar nela, fale com as administradoras da viagem.</p>
      </InvitationNotice>
    );
  }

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
