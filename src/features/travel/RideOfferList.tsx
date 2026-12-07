"use client";

import { useState } from "react";

import { Select } from "@/design-system";

import { PersonName } from "./PersonName";
import { filterRideMembers, type RideDirection, type RideOffer } from "./ride-filters";

function legsLabel(travel: RideOffer["travel"]) {
  if (travel?.rideOutbound && travel.rideReturn) return "Ida e retorno";
  if (travel?.rideOutbound) return "Somente ida";
  if (travel?.rideReturn) return "Somente retorno";
  return "";
}

export function RideOfferList({ members, note }: {
  members: RideOffer[];
  /** Why the list may be incomplete for this person. */
  note?: string;
}) {
  const [direction, setDirection] = useState<RideDirection>("all");
  const visible = filterRideMembers(members, direction);
  return (
    <section className="ec-panel travel-list" aria-labelledby="travel-list-offers">
      <div className="ec-panel__head">
        <h2 id="travel-list-offers">Oferecem carona</h2>
        <span className="travel-list__filter">
          <label className="ec-visually-hidden" htmlFor="ride-direction">Trecho</label>
          <Select id="ride-direction" value={direction} onChange={(event) => setDirection(event.target.value as RideDirection)}>
            <option value="all">Todos os trechos</option>
            <option value="outbound">Ida</option>
            <option value="return">Retorno</option>
          </Select>
        </span>
      </div>
      {visible.length ? (
        <ul className="travel-list__people">
          {visible.map((person) => (
            <li key={person.id}><PersonName name={person.name} whatsappUrl={person.whatsappUrl} /><span className="travel-list__detail">{legsLabel(person.travel)}</span></li>
          ))}
        </ul>
      ) : !note && <p className="travel-list__empty">Ninguém oferece carona neste trecho.</p>}
      {note && <p className="travel-list__note">{note}</p>}
    </section>
  );
}
