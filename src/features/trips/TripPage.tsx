import { Tabs } from "@/design-system";

import { formatTripDatesLong, tripCityState, tripDayCount, type Trip } from "./trip";

const tripPath = (slug: string, page: string) => `/trips/${encodeURIComponent(slug)}/${page}`;

/** The trip's areas as tabs (EC/Tab); each is its own page. */
export function TripTabs({ slug, current }: { slug: string; current: "overview" | "members" | "travel" | "payments" }) {
  const items = [
    { id: "overview", label: "Visão da viagem" },
    { id: "members", label: "Participantes" },
    { id: "travel", label: "Transporte" },
    { id: "payments", label: "Pagamentos" },
  ].map(({ id, label }) => ({ label, href: tripPath(slug, id), current: id === current }));
  return <Tabs label="Áreas da viagem" items={items} />;
}

/** "Onde vamos nos encontrar": the address (or destination), the dates and the map link. */
export function MeetingPlace({ trip }: { trip: Pick<Trip, "address" | "locationName" | "startsAt" | "endsAt" | "mapUrl"> & { city?: string; state?: string; whatsappGroupUrl?: string } }) {
  const cityState = tripCityState(trip);
  const place = trip.address || trip.locationName;
  const days = tripDayCount(trip);
  const dates = formatTripDatesLong(trip);
  return (
    <section className="ec-panel meeting-place" aria-labelledby="meeting-place">
      <h2 id="meeting-place">Onde vamos nos encontrar</h2>
      <p className="meeting-place__address">{place || cityState || "Local a definir"}</p>
      {place && cityState && !place.includes(cityState) && <p className="meeting-place__dates">{cityState}</p>}
      <p className="meeting-place__dates">
        {dates}
        {days !== null && ` · ${days === 1 ? "1 dia" : `${days} dias`} com o grupo`}
      </p>
      {(trip.mapUrl || trip.whatsappGroupUrl) && (
        <div className="meeting-place__links">
          {trip.mapUrl && (
            <a className="ec-button ec-button--secondary ec-button--md ec-link-button meeting-place__map" href={trip.mapUrl} target="_blank" rel="noopener noreferrer">
              Abrir mapa
            </a>
          )}
          {trip.whatsappGroupUrl && (
            <a className="ec-button ec-button--secondary ec-button--md ec-link-button meeting-place__map" href={trip.whatsappGroupUrl} target="_blank" rel="noopener noreferrer">
              Entrar no grupo do WhatsApp
            </a>
          )}
        </div>
      )}
    </section>
  );
}
