import Link from "next/link";

import { PageHeading } from "@/components/PageHeading";
import { ConsentForm } from "@/features/notifications/ConsentForm";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

export default async function NotificationSettingsPage() {
  const userId = await requireUserId();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, paymentReminderConsentAt: true },
  });

  return (
    <main className="members-page">
      <PageHeading title="Lembretes, só se você quiser." description="Preferências de comunicação · Lembretes de pagamento por e-mail." />
      <p>
        Os lembretes de pagamento são opcionais e vão para o e-mail da sua
        conta Google. A autorização é registrada somente quando você confirma
        sua escolha.
      </p>
      <p>E-mail: {user.email}</p>
      <ConsentForm initialConsent={Boolean(user.paymentReminderConsentAt)} />
      <p><Link href="/privacidade">Política de privacidade</Link></p>
    </main>
  );
}
