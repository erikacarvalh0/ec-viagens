import { LinkButton } from "@/design-system";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { GoogleSignInButton } from "@/features/auth/GoogleSignInButton";
import { AcceptInvitation } from "@/features/members/AcceptInvitation";
import { getInvitation } from "@/features/members/invitations";
import { formatTripDatesLong } from "@/features/trips/trip";
import { toDateInputValue } from "@/lib/dates";
import { auth } from "@/lib/auth";

type PageProps = {
  params: Promise<{ token: string }>;
};

const expiryDate = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

export default async function InvitationPage({ params }: PageProps) {
  const { token } = await params;
  const [invitation, session] = await Promise.all([getInvitation(token), auth()]);
  const userId = session?.user?.id;
  const home = <LinkButton className="auth-card__action" href="/dashboard">Voltar ao início</LinkButton>;

  // The same page for unknown, used, revoked and expired links: it reveals
  // nothing about which one it was.
  if (!invitation || invitation.status !== "PENDING" || invitation.expiresAt <= new Date()) {
    return (
      <AuthLayout title="Este convite não está mais disponível." footnote="Convites usados, expirados ou revogados não podem ser reutilizados.">
        <p>Peça um novo convite a quem organiza a viagem. Seu acesso continua protegido.</p>
        {home}
      </AuthLayout>
    );
  }

  const { trip } = invitation;
  if (trip.archivedAt) {
    return (
      <AuthLayout title="Esta viagem foi arquivada." footnote="Viagens arquivadas não aceitam novas participantes.">
        <p>A viagem {trip.name} não aceita novas participantes. Se precisa entrar nela, fale com as administradoras da viagem.</p>
        {home}
      </AuthLayout>
    );
  }

  if (!userId) {
    return (
      <AuthLayout title="Você está na lista!" footnote="Na primeira vez, sua conta é criada automaticamente.">
        <p>Você recebeu um convite {invitation.shared ? "compartilhável" : "individual"} para a viagem {trip.name}. Entre com sua conta Google para continuar.</p>
        <GoogleSignInButton callbackUrl={`/invite/${token}`} label="Continuar com Google" />
      </AuthLayout>
    );
  }

  const where = trip.locationName ? `, em ${trip.locationName}` : "";
  const dates = trip.startsAt || trip.endsAt
    ? ` ${formatTripDatesLong({ startsAt: toDateInputValue(trip.startsAt), endsAt: toDateInputValue(trip.endsAt) })}.`
    : "";
  return (
    <AuthLayout
      title="Falta pouco para fazer parte."
      footnote={`Convite ${invitation.shared ? "compartilhável" : "individual · uso único"} · válido até ${expiryDate.format(invitation.expiresAt)}.`}
    >
      <p>Confirme sua participação na viagem {trip.name}{where}.{dates}</p>
      <AcceptInvitation token={token} />
    </AuthLayout>
  );
}
