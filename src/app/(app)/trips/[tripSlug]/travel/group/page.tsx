import { CarFront } from "lucide-react";

import { PageHeading } from "@/components/PageHeading";
import { LinkButton, Metric, Notice, SectionHeading, Table } from "@/design-system";
import { count } from "@/features/dashboard/format";
import { transportInformed } from "@/features/dashboard/summary";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { responsibilityAreas } from "@/features/responsibilities/schema";
import { describeTravelChoices, getCoordinationGroups } from "@/features/travel/coordination";
import { countRideDirections } from "@/features/travel/ride-counts";
import { RideOfferList } from "@/features/travel/RideOfferList";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ tripSlug: string }> };

/**
 * Layout 18: the group's transport. Every list keeps its visibility rule (see
 * getCoordinationGroups); a responsibility shows nothing more.
 */
export default async function GroupTravelPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const current = await getTripMemberBySlugOrNotFound(tripSlug);
  const tripId = current.trip.id;
  const isAdmin = current.role === "ADMIN";

  // Only the display name of the others: ride coordination needs nothing else.
  const members = await prisma.tripMember.findMany({
    where: { tripId },
    include: { user: { select: { name: true } }, travel: true },
    orderBy: { user: { name: "asc" } },
  });
  const titles = isAdmin ? [] : await prisma.memberTitle.findMany({ where: { memberId: current.id }, select: { title: true } });

  const groups = getCoordinationGroups(
    members.map((member) => ({
      id: member.id,
      // Marks the person's own name in the lists.
      name: member.id === current.id ? `${member.user.name} (você)` : member.user.name,
      travel: member.travel,
    })),
    current.id,
    isAdmin,
  );

  // Only numbers, so everyone sees how many rides are offered.
  const offering = members.filter((member) => member.travel?.offersRide);
  const rideCounts = countRideDirections(offering);
  const pending = members.filter((member) => !transportInformed(member.travel));

  const peopleMetric = (group: { people: unknown[]; restricted: boolean }, detail: string, hidden: string) =>
    group.restricted
      ? { value: "—", detail: hidden }
      : { value: count(group.people.length, "pessoa", "pessoas"), detail };
  const needs = peopleMetric(groups.rideSeekers, "Para a viagem", "Aparece para quem oferece carona");
  const van = peopleMetric(groups.vanInterested, "Para a viagem", "Aparece para quem tem interesse em van");

  const sections = [
    { id: "seekers", title: "Precisam de carona", group: groups.rideSeekers, note: "A lista completa aparece para quem oferece carona." },
    { id: "uber", title: "Compartilhar Uber", group: groups.uberSharing, note: "A lista aparece para quem também quer compartilhar Uber." },
    { id: "van", title: "Interessados em van", group: groups.vanInterested, note: "A lista aparece para quem também tem interesse em van." },
  ];

  const roleLine = isAdmin
    ? "Você administra esta viagem."
    : titles.length
      ? `Sua função: ${titles.map(({ title }) => responsibilityAreas[title].toLowerCase()).join(" e ")}.`
      : "Combine o transporte com o grupo.";

  return (
    <main className="members-page travel-group">
      <PageHeading
        title="Vamos organizar o caminho do grupo."
        description={`${current.trip.name} · ${roleLine}`}
        action={<LinkButton href={`/trips/${encodeURIComponent(tripSlug)}/travel`}>Meu transporte</LinkButton>}
      />

      <ul className="overview__metrics">
        <li><Metric icon={CarFront} label="Oferecem carona" value={count(offering.length, "pessoa", "pessoas")}
          detail={`${rideCounts.outbound} na ida · ${rideCounts.return} no retorno`} /></li>
        <li><Metric icon={CarFront} label="Precisam de carona" value={needs.value} detail={needs.detail} /></li>
        <li><Metric icon={CarFront} label="Interesse em van" value={van.value} detail={van.detail} /></li>
      </ul>

      {titles.length > 0 && (
        <Notice title={`Sua função: ${titles.map(({ title }) => responsibilityAreas[title].toLowerCase()).join(" e ")}`}>
          Ajude o grupo a combinar horários e origens. A função não permite alterar acessos, finanças ou dados de outras pessoas, e as listas seguem as mesmas regras para todo o grupo.
        </Notice>
      )}

      <div className="travel-groups">
        <RideOfferList
          members={groups.rideOffers.people.map(({ id, name, travel }) => ({ id, name, travel: travel ? { rideOutbound: travel.rideOutbound, rideReturn: travel.rideReturn } : null }))}
          note={groups.rideOffers.restricted ? "A lista completa aparece para quem precisa de carona." : undefined}
        />
        {sections.map(({ id, title, group, note }) => (
          <section key={id} className="ec-panel travel-list" aria-labelledby={`travel-list-${id}`}>
            <div className="ec-panel__head">
              <h2 id={`travel-list-${id}`}>{title}</h2>
              {!group.restricted && <span className="travel-list__count">{count(group.people.length, "pessoa", "pessoas")}</span>}
            </div>
            {group.people.length ? (
              <ul className="travel-list__people">
                {group.people.map((person) => <li key={person.id}><span>{person.name}</span></li>)}
              </ul>
            ) : (
              !group.restricted && <p className="travel-list__empty">Ninguém neste grupo por enquanto.</p>
            )}
            {group.restricted && <p className="travel-list__note">{note}</p>}
          </section>
        ))}
      </div>

      {isAdmin && (
        <>
          <section className="ec-panel travel-list" aria-labelledby="travel-list-pending">
            <div className="ec-panel__head">
              <h2 id="travel-list-pending">Informações pendentes</h2>
              <span className="travel-list__count">{count(pending.length, "pessoa", "pessoas")}</span>
            </div>
            {pending.length
              ? <p className="travel-list__empty">Ainda não informaram seu deslocamento: {pending.map((member) => member.user.name).join(", ")}.</p>
              : <p className="travel-list__empty">Todo o grupo já informou o deslocamento.</p>}
          </section>
          <section className="travel-group__summary" aria-labelledby="travel-summary-heading">
            <SectionHeading id="travel-summary-heading" title="Resumo para administradoras" />
            <Table
            caption="Transporte de cada pessoa"
            columns={[{ label: "Pessoa", strong: true }, { label: "Modalidade" }, { label: "Escolhas", muted: true }]}
            rows={members.map((member) => ({
              key: member.id,
              cells: [member.user.name, member.travel?.transportMode || "Não informada", describeTravelChoices(member.travel)],
            }))}
            />
          </section>
        </>
      )}
    </main>
  );
}
