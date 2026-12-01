import Link from "next/link";

import { PageHeading } from "@/components/PageHeading";
import { matchSavedLocation } from "@/features/profile/locations";
import { ProfileForm } from "@/features/profile/ProfileForm";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

export default async function ProfilePage() {
  const userId = await requireUserId();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { name: true, email: true, city: true, state: true, whatsapp: true },
  });

  return (
    <main className="members-page">
      <PageHeading title="Seu jeito de estar no grupo." description="Meu perfil · Seus dados de contato e de onde você costuma sair." />
      <p>E-mail: {user.email}</p>
      <p>Você entra com a conta Google deste e-mail.</p>
      <ProfileForm initial={{
        name: user.name,
        // Older profiles may hold a state or city typed by hand.
        ...matchSavedLocation(user.state, user.city),
        whatsapp: user.whatsapp ?? "",
      }} />
      <p><Link href="/settings/notifications">Preferências de notificações</Link></p>
    </main>
  );
}
