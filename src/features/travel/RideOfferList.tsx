"use client";

import { useState } from "react";

import { Card, Select } from "@/design-system";

import { filterRideMembers, type RideDirection, type RideOffer } from "./ride-filters";

export function RideOfferList({ members, note }: {
  members: RideOffer[];
  /** Why the list may be incomplete for this person. */
  note?: string;
}) {
  const [direction, setDirection] = useState<RideDirection>("all");
  const visible = filterRideMembers(members, direction);
  return (
    <Card padding="md">
      <h2>Oferecem carona</h2>
      <label htmlFor="ride-direction">Trecho</label>
      <Select id="ride-direction" value={direction} onChange={(event) => setDirection(event.target.value as RideDirection)}>
        <option value="all">Todos os trechos</option>
        <option value="outbound">Ida</option>
        <option value="return">Volta</option>
      </Select>
      {visible.length ? (
        <ul>{visible.map((person) => <li key={person.id}>{person.name}</li>)}</ul>
      ) : !note && <p>Nenhuma participante oferece carona neste trecho.</p>}
      {note && <p className="muted">{note}</p>}
    </Card>
  );
}
