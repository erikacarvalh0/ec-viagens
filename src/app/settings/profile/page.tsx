import Link from "next/link";

import { PageHeader } from "@/components/PageHeader";
import { formatCpf } from "@/features/profile/cpf";
import { ProfileForm } from "@/features/profile/ProfileForm";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

export default async function ProfilePage() {
  const userId = await requireUserId();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { name: true, email: true, city: true, state: true, whatsapp: true, cpf: true },
  });

  return (
    <main className="members-page">
      <PageHeader backHref="/dashboard" backLabel="Voltar às viagens" eyebrow="MINHA CONTA" title="Meu perfil" />
      <p>E-mail: {user.email}</p>
      <p>Você entra com a conta Google deste e-mail.</p>
      <ProfileForm initial={{
        name: user.name,
        city: user.city ?? "",
        state: user.state ?? "",
        whatsapp: user.whatsapp ?? "",
        cpf: user.cpf ? formatCpf(user.cpf) : "",
      }} />
      <p><Link href="/settings/notifications">Preferências de notificações</Link></p>
    </main>
  );
}
