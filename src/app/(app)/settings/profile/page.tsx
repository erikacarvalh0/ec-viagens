import { PageHeading } from "@/components/PageHeading";
import { Button, LinkButton } from "@/design-system";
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
    select: { name: true, email: true, city: true, state: true, whatsapp: true },
  });

  return (
    <main className="members-page account-page">
      <PageHeading title="Seu jeito de estar no grupo." description="Mantenha seus dados atualizados para facilitar a organização das viagens." />
      <section className="ec-panel account-card" aria-labelledby="profile-heading">
        <h2 id="profile-heading">Informações pessoais</h2>
        <ProfileForm
          email={user.email}
          initial={{
            name: user.name,
            // Older profiles may hold a state or city typed by hand.
            ...matchSavedLocation(user.state, user.city),
            whatsapp: user.whatsapp ?? "",
          }}
        />
      </section>
      <section className="ec-panel account-card" aria-label="Conta">
        <p className="account-card__text">Sua conta está vinculada ao Google.</p>
        <div className="account-card__actions">
          <LinkButton variant="secondary" href="/settings/notifications">Preferências de comunicação</LinkButton>
          <form action={logout}>
            <Button type="submit" variant="ghost">Sair da conta</Button>
          </form>
        </div>
      </section>
    </main>
  );
}
