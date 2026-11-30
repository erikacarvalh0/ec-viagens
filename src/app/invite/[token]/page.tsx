import Link from "next/link";
import { notFound } from "next/navigation";

import { Card } from "@/design-system";
import { AcceptInvitation } from "@/features/members/AcceptInvitation";
import { isEmailVerified } from "@/features/auth/verified-email";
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
  const verified = userId ? await isEmailVerified(userId) : false;

  return (
    <main className="auth-page">
      <Card className="auth-card" padding="lg">
        <p className="eyebrow">CONVITE ESPECIAL</p>
        <h1>Você foi convidada ♡</h1>
        <p>Participe da viagem {invitation.trip.name}.</p>

        {userId && verified ? (
          <AcceptInvitation token={token} />
        ) : userId ? (
          <p role="status">
            Confirme seu e-mail para aceitar o convite. Abra o link que enviamos
            ou <Link href="/settings/profile">reenvie a confirmação em Meu perfil</Link>,
            depois volte a este convite.
          </p>
        ) : (
          <p>
            <Link href={`/login?callbackUrl=${encodeURIComponent(
              `/invite/${token}`,
            )}`}>
              Entre na sua conta
            </Link>{" "}
            para aceitar o convite. Ainda não tem uma conta?{" "}
            <Link href={`/register?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`}>Cadastre-se</Link>.
          </p>
        )}
      </Card>
    </main>
  );
}
