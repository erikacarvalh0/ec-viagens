import Link from "next/link";

import { EmailVerificationForm } from "@/features/auth/EmailVerificationForm";
import { googleSignInEnabled } from "@/features/auth/google";
import { GoogleAccountSection } from "@/features/auth/GoogleAccountSection";
import { ProfileForm } from "@/features/profile/ProfileForm";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string | string[] }>;
}) {
  const userId = await requireUserId();
  const { google } = await searchParams;
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { emailVerifiedAt: true, name: true, email: true, city: true, state: true, whatsapp: true, googleSubject: true, passwordHash: true },
  });

  return (
    <main className="members-page">
      <Link href="/dashboard">← Voltar às viagens</Link>
      <p className="eyebrow">MINHA CONTA</p>
      <h1>Meu perfil</h1>
      <p>E-mail: {user.email}</p>
      {user.emailVerifiedAt ? <p>E-mail confirmado</p> : <EmailVerificationForm />}
      <ProfileForm initial={{
        name: user.name,
        city: user.city ?? "",
        state: user.state ?? "",
        whatsapp: user.whatsapp ?? "",
      }} />
      <GoogleAccountSection
        enabled={googleSignInEnabled()}
        hasPassword={Boolean(user.passwordHash)}
        linked={Boolean(user.googleSubject)}
        status={typeof google === "string" ? google : undefined}
      />
      <p><Link href="/settings/notifications">Preferências de notificações</Link></p>
    </main>
  );
}
