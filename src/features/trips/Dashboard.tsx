"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";

import { PageHeading } from "@/components/PageHeading";
import { Button } from "@/design-system";

import { createTrip } from "./actions";
import { TripDetails } from "./TripDetails";
import { TripForm } from "./TripForm";
import { TripOverview } from "./TripOverview";
import type { Trip } from "./trip";
import { filterTripsByArchive } from "./history";
import { searchTrips } from "./search";
import { sortTrips, type TripSort } from "./sort";

/** The page showing the trips: the overview, active trips or the history. */
export type DashboardView = "overview" | "trips" | "history";

const HEADINGS: Record<DashboardView, [string, string]> = {
  overview: ["Sua próxima boa história começa aqui.", "Suas viagens, seu grupo e tudo o que precisa de atenção, em um só lugar."],
  trips: ["Suas próximas histórias.", "As viagens que você administra ou de que participa."],
  history: ["Boas histórias ficam.", "Viagens arquivadas, para consultar quando quiser."],
};

type DashboardProps = {
  initialTrips: Trip[];
  view: DashboardView;
  galleryEnabled?: boolean;
};

export function Dashboard({ initialTrips, view, galleryEnabled = false }: DashboardProps) {
  const router = useRouter();
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<TripSort>("date-asc");
  const [trips, setTrips] = useState(initialTrips);
  const selectedTrip = trips.find((trip) => trip.id === selectedTripId);
  const archived = view === "history";
  const visibleTrips = sortTrips(searchTrips(filterTripsByArchive(trips, archived), search), sort);
  const [title, description] = HEADINGS[view];

  return (
    <main className="dashboard">
      <PageHeading
        title={title}
        description={description}
        action={!archived && (
          <Button onClick={() => setIsFormOpen(true)}>
            <Plus aria-hidden="true" size={17} />
            Nova viagem
          </Button>
        )}
      />

      {selectedTrip ? (
        <TripDetails galleryEnabled={galleryEnabled} onBack={() => setSelectedTripId(null)} trip={selectedTrip} />
      ) : (
        <>
        <label className="trip-search">
          Buscar viagens
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome ou destino" aria-label="Buscar viagens por nome ou destino" />
        </label>
        <label htmlFor="trip-sort">Ordenar viagens</label>
        <select id="trip-sort" value={sort} onChange={(event) => setSort(event.target.value as TripSort)}>
          <option value="date-asc">Data de ida: mais próxima primeiro</option>
          <option value="date-desc">Data de ida: mais distante primeiro</option>
        </select>
        <TripOverview
          hydrated
          archived={archived}
          onCreate={() => setIsFormOpen(true)}
          onOpenTrip={setSelectedTripId}
          trips={visibleTrips}
        />
        </>
      )}

      {isFormOpen && (
        <TripForm
          onClose={() => setIsFormOpen(false)}
          onCreate={async (draft) => {
            const { id, slug } = await createTrip(draft);

            setTrips((previous) => [
              {
                ...draft,
                id,
                slug,
                createdAt: new Date().toISOString(),
              },
              ...previous,
            ]);
            setIsFormOpen(false);
            router.refresh();
          }}
        />
      )}
    </main>
  );
}
