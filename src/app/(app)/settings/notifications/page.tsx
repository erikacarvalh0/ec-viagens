import Link from "next/link";

import { PageHeading } from "@/components/PageHeading";
import { ConsentForm } from "@/features/notifications/ConsentForm";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

/** Layout 25, with reminders by e-mail (the layout's WhatsApp beta is not implemented). */
export default async function NotificationSettingsPage() {
  const userId = await requireUserId();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { email: true, paymentReminderConsentAt: true },
  });

  return (
    <main className="members-page account-page">
      <PageHeading title="Lembretes, só se você quiser." description="O consentimento é opcional e pode ser retirado a qualquer momento." />
      <ConsentForm email={user.email} initialConsent={Boolean(user.paymentReminderConsentAt)} />
      <p className="account-page__footer"><Link className="ec-link" href="/privacidade">Política de privacidade</Link></p>
    </main>
  );
}
