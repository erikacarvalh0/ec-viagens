import { CalendarDays, CarFront, Users, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { PageHeading } from "@/components/PageHeading";
import { AttentionCard, Badge, LinkButton, Metric, SectionHeading, TripCard, type AttentionItem } from "@/design-system";
import { CHARGE_STATUS_LABELS, CHARGE_STATUS_TONES } from "@/features/payments/status";
import { formatBRL } from "@/features/payments/schema";
import { NewTripButton } from "@/features/trips/NewTripButton";
import { tripCardProps, type TripSummary } from "@/features/trips/trip-card";

import { shortDate } from "./format";
import type { AdminSummary, OpenCharge, Overview as OverviewData } from "./summary";

type Loaded = Exclude<OverviewData, { kind: "empty" }>;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const tripPath = (trip: { slug: string }, page: string) => `/trips/${encodeURIComponent(trip.slug)}/${page}`;

const TITLE = {
  VAN_COORDINATOR: { short: "Van", function: "Coordenar van", task: "Organizar a ida e a volta de van", heading: (trip: string) => `Você coordena a van do ${trip}.` },
  ORGANIZER: { short: "Organização", function: "Organização", task: "Ajudar na organização da viagem", heading: (trip: string) => `Você ajuda a organizar o ${trip}.` },
} as const;

function openTotal(charges: OpenCharge[]) {
  return charges.reduce((sum, charge) => sum + charge.outstandingCents, 0);
}

function chargeItem(charge: OpenCharge): AttentionItem {
  return {
    icon: Wallet,
    title: charge.planName,
    text: `${charge.tripName} · ${formatBRL(charge.outstandingCents)} · ${charge.status === "OVERDUE" ? "Venceu em" : "Vence em"} ${shortDate(charge.dueAt)}`,
    link: { label: "Ver cobrança", href: tripPath({ slug: charge.tripSlug }, "payments") },
  };
}

function transportItem(trip: TripSummary): AttentionItem {
  return {
    icon: CarFront,
    title: trip.locationName ? `Como você vai para ${trip.locationName}?` : `Como você vai para o ${trip.name}?`,
    text: `${trip.name} · Informe sua ida e seu retorno.`,
    link: { label: "Informar transporte", href: tripPath(trip, "travel") },
  };
}

function MetricRow({ items }: { items: Array<{ icon: LucideIcon; label: string; value: string; detail: string }> }) {
  return (
    <ul className="overview__metrics">
      {items.map((item) => <li key={item.label}><Metric {...item} /></li>)}
    </ul>
  );
}

function UpcomingTrips({ data, today }: { data: Loaded; today: string }) {
  const { featured } = data;
  const responsible = data.responsibility ? TITLE[data.responsibility.title].short : null;
  const featuredOverrides = {
    admin: { eyebrow: "VOCÊ ADMINISTRA ESTA VIAGEM", actionLabel: "Gerenciar viagem" },
    participant: { eyebrow: "VOCÊ PARTICIPA DESTA VIAGEM" },
    responsible: { eyebrow: "PARTICIPANTE COM FUNÇÃO ATRIBUÍDA", ...(responsible ? { role: `Responsável · ${responsible}` } : {}) },
  }[data.kind];
  return (
    <section className="overview__trips" aria-labelledby="overview-trips">
      <SectionHeading id="overview-trips" title="Próximas viagens" action={{ label: "Ver todas", href: "/trips" }} />
      <ul className="overview__trip-list">
        {data.trips.slice(0, 2).map((trip) => (
          <li key={trip.id}>
            {trip === featured
              ? <TripCard {...tripCardProps(trip, { next: true, today })} {...featuredOverrides} variant="primary" />
              : <TripCard {...tripCardProps(trip, { next: false, today })} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function AdminFinance({ trip, admin }: { trip: TripSummary; admin: AdminSummary }) {
  return (
    <section className="ec-panel overview__finance" aria-label={`Financeiro · ${trip.name}`}>
      <div className="ec-panel__head">
        <h2>Financeiro · {trip.name}</h2>
        <Link href={tripPath(trip, "payments/report")} className="ec-link">Ver relatório →</Link>
      </div>
      {admin.expectedCents === 0 ? (
        <p className="overview__none">Nenhuma cobrança emitida nesta viagem ainda. <Link href={tripPath(trip, "payments")} className="ec-link">Criar um plano de pagamento →</Link></p>
      ) : (
        <>
          <p className="overview__total"><strong>{formatBRL(admin.expectedCents)}</strong> previstos na viagem</p>
          <dl className="overview__rows">
            <div>
              <dt>Recebido<small>Pagamentos registrados</small></dt>
              <dd><Badge tone="success">{percent(admin.paidCents, admin.expectedCents)}%</Badge><strong>{formatBRL(admin.paidCents)}</strong></dd>
            </div>
            <div>
              <dt>Pendente<small>{count(admin.openCharges, "cobrança em aberto", "cobranças em aberto")}{admin.overdueCents > 0 && ` · ${formatBRL(admin.overdueCents)} em atraso`}</small></dt>
              <dd><Badge tone="warning">{percent(admin.outstandingCents, admin.expectedCents)}%</Badge><strong>{formatBRL(admin.outstandingCents)}</strong></dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}

function PersonalFinance({ charges }: { charges: OpenCharge[] }) {
  return (
    <section className="ec-panel overview__finance" aria-label="Seus pagamentos">
      <div className="ec-panel__head">
        <h2>Seus pagamentos</h2>
        <Link href="/payments" className="ec-link">Ver cobranças →</Link>
      </div>
      {charges.length === 0 ? (
        <p className="overview__none">Nenhuma cobrança em aberto. Tudo certo com a sua parte.</p>
      ) : (
        <>
          <p className="overview__total"><strong>{formatBRL(openTotal(charges))}</strong> em aberto</p>
          <ul className="overview__rows">
            {charges.slice(0, 3).map((charge) => (
              <li key={charge.id}>
                <p>{charge.planName}<small>{charge.tripName} · {shortDate(charge.dueAt)}</small></p>
                <p><Badge tone={CHARGE_STATUS_TONES[charge.status]}>{CHARGE_STATUS_LABELS[charge.status]}</Badge><strong>{formatBRL(charge.outstandingCents)}</strong></p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const pendencies = (n: number) => (n > 0 ? count(n, "pendência", "pendências") : undefined);

/** The overview (/dashboard) in its admin, participant or responsible version. */
export function Overview({ data, today }: { data: Loaded; today: string }) {
  const { featured, openCharges, awaitingTransport } = data;
  const openCents = openTotal(openCharges);
  const chargesMetric = {
    icon: Wallet,
    label: "Suas cobranças em aberto",
    value: formatBRL(openCents),
    detail: openCharges.length ? count(openCharges.length, "cobrança a acompanhar", "cobranças a acompanhar") : "Nada em aberto",
  };

  if (data.kind === "admin" && data.admin) {
    const admin = data.admin;
    const items: AttentionItem[] = [];
    if (admin.pendingInvitations > 0) {
      items.push({
        icon: Users,
        title: `${count(admin.pendingInvitations, "convite aguarda", "convites aguardam")} aceite`,
        text: `${featured.name} · Acompanhe os convites enviados.`,
        link: { label: "Gerenciar convites", href: tripPath(featured, "members") },
      });
    }
    if (admin.missingTransport > 0) {
      items.push({
        icon: CarFront,
        title: `${count(admin.missingTransport, "pessoa sem transporte informado", "pessoas sem transporte informado")}`,
        text: `${featured.name} · Consulte as preferências do grupo.`,
        link: { label: "Consultar deslocamentos", href: tripPath(featured, "travel") },
      });
    }
    return (
      <main className="overview">
        <PageHeading
          title="O próximo encontro está nas suas mãos."
          description="Acompanhe o grupo e as finanças das viagens que você administra."
          action={<NewTripButton />}
        />
        <MetricRow items={[
          { icon: Users, label: "Participantes da viagem", value: count(admin.memberCount, "pessoa", "pessoas"), detail: `${featured.name} · ${count(admin.pendingInvitations, "convite em aberto", "convites em aberto")}` },
          { icon: Wallet, label: "Recebido na viagem", value: formatBRL(admin.paidCents), detail: `${featured.name} · ${percent(admin.paidCents, admin.expectedCents)}% do previsto` },
          { icon: Wallet, label: "Pendente na viagem", value: formatBRL(admin.outstandingCents), detail: `${featured.name} · ${count(admin.openCharges, "cobrança em aberto", "cobranças em aberto")}` },
        ]} />
        <UpcomingTrips data={data} today={today} />
        <div className="overview__panels">
          <AttentionCard title="Atenção do administrador" badge={pendencies(items.length)} items={items} empty="Nada pendente por aqui." />
          <AdminFinance trip={featured} admin={admin} />
        </div>
        <p className="overview__note">Acesso administrativo apenas às viagens em que você é administradora.</p>
      </main>
    );
  }

  if (data.kind === "responsible" && data.responsibility) {
    const { responsibility } = data;
    const title = TITLE[responsibility.title];
    const ownTransportMissing = awaitingTransport.includes(featured);
    const items: AttentionItem[] = [{
      icon: CarFront,
      title: responsibility.description || title.task,
      text: `${featured.name} · Consulte as preferências do grupo.`,
      link: {
        label: responsibility.title === "VAN_COORDINATOR" ? "Ver interessados em van" : "Ver transporte do grupo",
        href: tripPath(featured, "travel"),
      },
    }];
    if (ownTransportMissing) {
      items.push({
        icon: CarFront,
        title: "Seu deslocamento ainda está pendente",
        text: "Informe também como você vai e como retorna.",
        link: { label: "Informar meu transporte", href: tripPath(featured, "travel") },
      });
    }
    return (
      <main className="overview">
        <PageHeading
          title="Seu grupo conta com você."
          description={`${title.heading(featured.name)} Acompanhe sua função e suas informações.`}
          action={<LinkButton href={tripPath(featured, "travel")}>Ver transporte</LinkButton>}
        />
        <MetricRow items={[
          { icon: CarFront, label: `Sua função no ${featured.name}`, value: title.function, detail: "Função atribuída pela administração" },
          chargesMetric,
          responsibility.vanInterest !== null
            ? { icon: CarFront, label: `Interesse em van · ${featured.name}`, value: count(responsibility.vanInterest, "pessoa", "pessoas"), detail: "Pelas preferências informadas" }
            : { icon: CarFront, label: "Seu transporte", value: count(awaitingTransport.length, "viagem", "viagens"), detail: awaitingTransport.length ? "aguarda suas informações" : "Tudo informado" },
        ]} />
        <UpcomingTrips data={data} today={today} />
        <div className="overview__panels">
          <AttentionCard title="Sua responsabilidade" badge="Função atribuída" items={items} empty="" />
          <PersonalFinance charges={openCharges} />
        </div>
        <p className="overview__note">Sua função é específica desta viagem. Suas cobranças continuam privadas.</p>
      </main>
    );
  }

  const items = [...awaitingTransport.map(transportItem), ...openCharges.slice(0, 3).map(chargeItem)];
  return (
    <main className="overview">
      <PageHeading
        title="Sua viagem, sem complicação."
        description="Acompanhe os encontros do seu grupo, suas cobranças e seu transporte."
        action={<LinkButton href="/trips">Minhas viagens</LinkButton>}
      />
      <MetricRow items={[
        { icon: CalendarDays, label: "Próximas viagens", value: String(data.trips.length), detail: "planejadas com o seu grupo" },
        chargesMetric,
        { icon: CarFront, label: "Seu transporte", value: count(awaitingTransport.length, "viagem", "viagens"), detail: awaitingTransport.length ? "aguarda suas informações" : "Tudo informado" },
      ]} />
      <UpcomingTrips data={data} today={today} />
      <div className="overview__panels">
        <AttentionCard title="O que precisa de você" badge={pendencies(items.length)} items={items} empty="Nada pendente por aqui. Aproveite!" />
        <PersonalFinance charges={openCharges} />
      </div>
      <p className="overview__note">Você acompanha suas próprias cobranças e informa seu deslocamento.</p>
    </main>
  );
}
