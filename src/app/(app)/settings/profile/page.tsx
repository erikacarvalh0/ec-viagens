import { PageHeading } from "@/components/PageHeading";
import Link from "next/link";

import { Button } from "@/design-system";
import { ConsentForm } from "@/features/notifications/ConsentForm";
import { logout } from "@/features/auth/actions";
import { matchSavedLocation } from "@/features/profile/locations";
import { ProfileForm } from "@/features/profile/ProfileForm";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

/** Layout 24. */
export default async function ProfilePage() {
  const userId = await requireUserId();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { name: true, email: true, city: true, state: true, whatsapp: true, paymentReminderConsentAt: true },
  });

  const location = matchSavedLocation(user.state, user.city);

  return (
    <main className="members-page account-page account-page--profile">
      <PageHeading title="Seu jeito de estar no grupo." description="Mantenha seus dados atualizados para facilitar a organização das viagens." />
      <div className="account-page__columns">
        <section className="ec-panel account-card" aria-labelledby="profile-heading">
          <h2 id="profile-heading">Informações pessoais</h2>
          <ProfileForm
            email={user.email}
            initial={{
              name: user.name,
              // Older profiles may hold a state or city typed by hand.
              ...location,
              whatsapp: user.whatsapp ?? "",
            }}
            // Saving as shown stores those in the lists' form.
            outdated={(user.state ?? "") !== location.state || (user.city ?? "") !== location.city}
          />
        </section>
        <div className="account-page__preferences">
          <section className="ec-panel account-card account-card--connection" aria-label="Conta">
            <p className="account-card__text">Sua conta está vinculada ao Google.</p>
            <form action={logout}>
              <Button type="submit" variant="ghost">Sair da conta</Button>
            </form>
          </section>
          <ConsentForm email={user.email} initialConsent={Boolean(user.paymentReminderConsentAt)} />
          <p className="account-page__footer"><Link className="ec-link" href="/privacidade">Política de privacidade</Link></p>
        </div>
      </div>
    </main>
  );
}
