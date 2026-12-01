import Link from "next/link";

import { PageHeader } from "@/components/PageHeader";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Shown for an unknown address and for trips or files the person cannot
 * open (e.g. a renamed trip, or one they are not part of). It lists only
 * the person's own trips, so it reveals nothing about the address asked for.
 */
export async function NotFoundPage() {
  const session = await auth();
  const userId = session?.user?.id;
  const memberships = userId
    ? await prisma.tripMember.findMany({
      where: { userId },
      select: { trip: { select: { id: true, name: true, slug: true, archivedAt: true } } },
      orderBy: { trip: { createdAt: "desc" } },
    })
    : [];

  return (
    <main className="members-page">
      <PageHeader backHref="/dashboard" backLabel="Voltar às viagens" eyebrow="PÁGINA NÃO ENCONTRADA" title="Não encontramos esta página" />
      <p>O endereço pode ter mudado ou você não tem acesso no momento.</p>
      {memberships.length > 0 ? (
        <section aria-labelledby="your-trips-heading">
          <h2 id="your-trips-heading">Suas viagens</h2>
          <ul>
            {memberships.map(({ trip }) => (
              <li key={trip.id}>
                <Link href={`/trips/${trip.slug}/overview`}>{trip.name}</Link>
                {trip.archivedAt && " (arquivada)"}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p>{userId ? "Você ainda não participa de nenhuma viagem." : <Link href="/login">Entrar</Link>}</p>
      )}
    </main>
  );
}
