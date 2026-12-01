"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { FieldError, errorProps } from "@/components/FieldError";
import { FormFeedback } from "@/components/FormFeedback";
import { useBlurValidation } from "@/components/useBlurValidation";
import { Button, Input } from "@/design-system";

import { saveTripChanges } from "./editing";
import { tripDraftErrors, tripDraftFromForm, tripDraftSchema, type TripDraft } from "./trip";

export function EditTripForm({
  tripId,
  slug,
  saved = false,
  initial,
}: {
  tripId: string;
  slug: string;
  /** Set after a rename moved the page to the new address. */
  saved?: boolean;
  initial: TripDraft;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState(saved ? "Viagem atualizada." : "");
  const [error, setError] = useState("");
  const validation = useBlurValidation((form) => tripDraftErrors(tripDraftFromForm(form)));
  const { errors } = validation;

  return (
    <form className="trip-form" {...validation.formProps} onSubmit={(event) => {
      event.preventDefault();
      if (!validation.validateAll(event.currentTarget)) return;
      const parsed = tripDraftSchema.safeParse(tripDraftFromForm(event.currentTarget));
      if (!parsed.success) return;
      setError("");
      startTransition(async () => {
        const result = await saveTripChanges(tripId, parsed.data);
        if (result.error) {
          setMessage("");
          setError(result.error);
          return;
        }
        if (result.slug && result.slug !== slug) {
          // A rename changes the trip's address; the old one stops working.
          router.replace(`/trips/${result.slug}/edit?salvo=1`);
          return;
        }
        setMessage("Viagem atualizada.");
        router.refresh();
      });
    }}>
      <div className="form-field">
        <label htmlFor="edit-trip-name">Nome da viagem *</label>
        <Input id="edit-trip-name" name="name" defaultValue={initial.name} maxLength={100} required disabled={pending}
          {...errorProps("edit-trip-name-error", errors.name)} />
        <FieldError id="edit-trip-name-error" message={errors.name} />
      </div>
      <div className="trip-form__dates">
        <div className="form-field">
          <label htmlFor="edit-trip-start">Data de ida</label>
          <Input id="edit-trip-start" name="startsAt" type="date" defaultValue={initial.startsAt} disabled={pending}
            {...errorProps("edit-trip-start-error", errors.startsAt)} />
          <FieldError id="edit-trip-start-error" message={errors.startsAt} />
        </div>
        <div className="form-field">
          <label htmlFor="edit-trip-end">Data de volta</label>
          <Input id="edit-trip-end" name="endsAt" type="date" defaultValue={initial.endsAt} disabled={pending}
            {...errorProps("edit-trip-end-error", errors.endsAt)} />
          <FieldError id="edit-trip-end-error" message={errors.endsAt} />
        </div>
      </div>
      <div className="form-field">
        <label htmlFor="edit-trip-location">Local</label>
        <Input id="edit-trip-location" name="locationName" defaultValue={initial.locationName} maxLength={120} disabled={pending}
          {...errorProps("edit-trip-location-error", errors.locationName)} />
        <FieldError id="edit-trip-location-error" message={errors.locationName} />
      </div>
      <div className="form-field">
        <label htmlFor="edit-trip-map">Link do mapa (HTTPS)</label>
        <Input id="edit-trip-map" name="mapUrl" type="url" defaultValue={initial.mapUrl} disabled={pending}
          {...errorProps("edit-trip-map-error", errors.mapUrl)} />
        <FieldError id="edit-trip-map-error" message={errors.mapUrl} />
      </div>
      <FormFeedback error={error} success={message} />
      <Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar alterações"}</Button>
    </form>
  );
}
