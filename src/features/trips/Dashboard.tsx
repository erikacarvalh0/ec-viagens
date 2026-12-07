"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus } from "lucide-react";

import { PageHeading } from "@/components/PageHeading";
import { Button, EmptyState, Input, Notice, SectionHeading, Select, TripCard } from "@/design-system";

import { createTrip } from "./actions";
import { TripForm } from "./TripForm";
import { filterTripsByArchive } from "./history";
import { searchTrips } from "./search";
import { sortTrips, sortTripsByPriority, type TripSort } from "./sort";
import { nextTripId, roleContextText, tripCardProps, type TripSummary } from "./trip-card";

/** The page showing the trips: the overview, active trips or the history. */
export type DashboardView = "overview" | "trips" | "history";

const HEADINGS: Record<DashboardView, [string, string]> = {
  overview: ["Sua próxima boa história começa aqui.", "Suas viagens, seu grupo e tudo o que precisa de atenção, em um só lugar."],
  trips: ["Suas próximas histórias.", "Encontre uma viagem pelo nome ou destino e reúna o grupo."],
  history: ["Boas histórias ficam.", "Consulte as viagens arquivadas e os registros preservados do seu grupo."],
};

type DashboardProps = {
  trips: TripSummary[];
  view: DashboardView;
  /** Today's calendar date in Brazil (YYYY-MM-DD), for the countdown and the next trip. */
  today: string;
};

/** Layouts 04, 05 and 10: the active trips or the history, searchable, as cards. */
export function Dashboard({ trips, view, today }: DashboardProps) {
  const router = useRouter();
  const [, startRefresh] = useTransition();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<TripSort>("date-asc");
  const archived = view === "history";
  const listed = filterTripsByArchive(trips, archived);
  const next = archived ? null : nextTripId(listed, today);
  const searched = searchTrips(listed, search);
  const visible = archived ? sortTrips(searched, sort) : sortTripsByPriority(searched, today, sort);
  const firstVisit = !archived && listed.length === 0;
  // The overview without active trips still shows the archived ones, as cards
  // like the active trips'.
  const pastTrips = view === "overview" && firstVisit ? sortTrips(filterTripsByArchive(trips, true), "date-desc") : [];
  const [title, description] = firstVisit
    ? ["Sua próxima história começa aqui.", "Você ainda não tem viagens ativas. Crie uma viagem ou aceite um convite."]
    : HEADINGS[view];
  const context = archived ? null : roleContextText(trips);
  const openForm = () => setIsFormOpen(true);

  return (
    <main className="dashboard">
      <PageHeading
        title={title}
        description={description}
        action={!archived && !firstVisit && (
          <Button onClick={openForm}>
            <Plus aria-hidden="true" size={17} />
            Nova viagem
          </Button>
        )}
      />

      {firstVisit ? (
        <>
          <EmptyState
            title={pastTrips.length ? "Vamos planejar o próximo encontro?" : "Vamos planejar o primeiro encontro?"}
            description="Crie uma viagem para começar a organizar os próximos bons momentos."
            action={<Button onClick={openForm}>{pastTrips.length ? "Criar nova viagem" : "Criar primeira viagem"}</Button>}
          />
          {pastTrips.length > 0 && (
            <section className="dashboard__past" aria-labelledby="past-trips">
              <SectionHeading id="past-trips" title="Viagens arquivadas" action={{ label: "Ver histórico", href: "/history" }} />
              <ul className="trip-list">
                {pastTrips.map((trip) => (
                  <li key={trip.id}>
                    <TripCard {...tripCardProps(trip, { next: false, today })} variant="secondary" />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : listed.length === 0 ? (
        <EmptyState
          title="Nenhuma viagem no histórico"
          description="Quando uma viagem for arquivada, ela continuará disponível aqui para todas as participantes."
        />
      ) : (
        <>
          <div className="trip-filters">
            <div className="form-field trip-filters__search">
              <label htmlFor="trip-search">{archived ? "Buscar no histórico" : "Buscar viagens"}</label>
              <Input id="trip-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome ou destino" />
            </div>
            <div className="form-field">
              <label htmlFor="trip-sort">Ordenar por</label>
              <Select id="trip-sort" value={sort} onChange={(event) => setSort(event.target.value as TripSort)}>
                <option value="date-asc">Data de ida · mais próxima</option>
                <option value="date-desc">Data de ida · mais distante</option>
              </Select>
            </div>
          </div>

          {visible.length === 0 ? (
            <p className="trip-list__none" role="status">Nenhuma viagem encontrada para “{search.trim()}”.</p>
          ) : (
            <ul className="trip-list">
              {visible.map((trip) => (
                <li key={trip.id}>
                  <TripCard {...tripCardProps(trip, { next: trip.id === next, today })} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {context && <Notice title="Cada viagem tem seu próprio contexto"><p>{context}</p></Notice>}
      {archived && listed.length > 0 && (
        <Notice title="Os registros continuam com o grupo">
          <p>Viagens arquivadas preservam participantes, responsabilidades, deslocamentos e registros financeiros conforme seu acesso.</p>
        </Notice>
      )}

      <TripForm
        open={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onCreate={async (draft) => {
          const created = await createTrip(draft);
          if ("error" in created) return created.error;
          setIsFormOpen(false);
          startRefresh(() => router.refresh());
        }}
      />
    </main>
  );
}
