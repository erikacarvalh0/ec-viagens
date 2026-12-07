import { CarFront } from "lucide-react";

import { PageHeading } from "@/components/PageHeading";
import { LinkButton, Metric, Notice, SectionHeading, Table } from "@/design-system";
import { count } from "@/features/dashboard/format";
import { transportInformed } from "@/features/dashboard/summary";
import { getTripMemberBySlugOrNotFound } from "@/features/members/permissions";
import { responsibilityAreas } from "@/features/responsibilities/schema";
import { describeTravelChoices, getCoordinationGroups } from "@/features/travel/coordination";
import { countRideDirections } from "@/features/travel/ride-counts";
import { PersonName } from "@/features/travel/PersonName";
import { RideOfferList } from "@/features/travel/RideOfferList";
import { TransportReminder } from "@/features/travel/TransportReminder";
import { whatsappChatUrl } from "@/features/travel/transport-reminder";
import { prisma } from "@/lib/prisma";

type PageProps = { params: Promise<{ tripSlug: string }> };

/**
 * Layout 18: the group's transport. Every list keeps its visibility rule (see
 * getCoordinationGroups): a list that does not concern the person is not
 * shown, and WhatsApp links show only in the lists shown. A responsibility
 * shows nothing more.
 */
export default async function GroupTravelPage({ params }: PageProps) {
  const { tripSlug } = await params;
  const current = await getTripMemberBySlugOrNotFound(tripSlug);
  const tripId = current.trip.id;
  const isAdmin = current.role === "ADMIN";

  // The name and WhatsApp of the others: ride coordination needs nothing else.
  const members = await prisma.tripMember.findMany({
    where: { tripId },
    include: { user: { select: { name: true, whatsapp: true } }, travel: true },
    orderBy: { user: { name: "asc" } },
  });
  const titles = isAdmin ? [] : await prisma.memberTitle.findMany({ where: { memberId: current.id }, select: { title: true } });

  const groups = getCoordinationGroups(
    members.map((member) => ({
      id: member.id,
      // Marks the person's own name in the lists.
      name: member.id === current.id ? `${member.user.name} (você)` : member.user.name,
      travel: member.travel,
      // Not one's own; only the lists shown to the person render it.
      whatsappUrl: member.id === current.id ? null : whatsappChatUrl(member.user.whatsapp),
    })),
    current.id,
    isAdmin,
  );

  // Only numbers, so everyone sees how many rides are offered.
  const offering = members.filter((member) => member.travel?.offersRide);
  const rideCounts = countRideDirections(offering);
  const pending = members.filter((member) => !transportInformed(member.travel));
  // The reminder goes to the others; the admin sending it knows about herself.
  const remind = pending.filter((member) => member.id !== current.id);

  const peopleMetric = (group: { people: unknown[]; restricted: boolean }, detail: string, hidden: string) =>
    group.restricted
      ? { value: "—", detail: hidden }
      : { value: count(group.people.length, "pessoa", "pessoas"), detail };
  const needs = peopleMetric(groups.rideSeekers, "Para a viagem", "Aparece para quem oferece carona");
  const van = peopleMetric(groups.vanInterested, "Para a viagem", "Aparece para quem tem interesse em van");

  // Only the lists about what the person marked (all of them for admins).
  const sections = [
    { id: "seekers", title: "Precisam de carona", group: groups.rideSeekers },
    { id: "uber", title: "Compartilhar Uber", group: groups.uberSharing },
    { id: "van", title: "Interessados em van", group: groups.vanInterested },
  ].filter(({ group }) => !group.restricted);
  const showOffers = !groups.rideOffers.restricted;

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

      {showOffers || sections.length ? (
        <div className="travel-groups">
          {showOffers && (
            <RideOfferList
              members={groups.rideOffers.people.map(({ id, name, travel, whatsappUrl }) => ({
                id, name, whatsappUrl, travel: travel ? { rideOutbound: travel.rideOutbound, rideReturn: travel.rideReturn } : null,
              }))}
            />
          )}
          {sections.map(({ id, title, group }) => (
            <section key={id} className="ec-panel travel-list" aria-labelledby={`travel-list-${id}`}>
              <div className="ec-panel__head">
                <h2 id={`travel-list-${id}`}>{title}</h2>
                <span className="travel-list__count">{count(group.people.length, "pessoa", "pessoas")}</span>
              </div>
              {group.people.length ? (
                <ul className="travel-list__people">
                  {group.people.map((person) => <li key={person.id}><PersonName name={person.name} whatsappUrl={person.whatsappUrl} /></li>)}
                </ul>
              ) : (
                <p className="travel-list__empty">Ninguém neste grupo por enquanto.</p>
              )}
            </section>
          ))}
        </div>
      ) : (
        <Notice title="As listas aparecem conforme o seu transporte">
          Em <a className="ec-link" href={`/trips/${encodeURIComponent(tripSlug)}/travel`}>Meu transporte</a>, marque se precisa de carona, oferece carona, quer compartilhar Uber ou tem interesse em van para ver com quem combinar.
        </Notice>
      )}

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
            {remind.length > 0 && !current.trip.archivedAt && (
              <TransportReminder
                tripId={tripId}
                names={remind.map((member) => member.user.name)}
                groupUrl={current.trip.whatsappGroupUrl ?? undefined}
              />
            )}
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
