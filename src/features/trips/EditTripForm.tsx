"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { useBlurValidation } from "@/components/useBlurValidation";
import { useDirtyForm } from "@/components/useDirtyForm";
import { FormFeedback } from "@/components/FormFeedback";
import { Button, LinkButton } from "@/design-system";

import { tripPath } from "./path";
import { saveTripChanges } from "./editing";
import { TripFields } from "./TripFields";
import { tripDraftErrors, tripDraftFromForm, tripDraftSchema, type TripDraft } from "./trip";

/** The "Editar <viagem>" card (EC/TripForm, Edit). Saving returns to the trip's page. */
export function EditTripForm({ tripId, tripName, slug, initial }: {
  tripId: string;
  tripName: string;
  slug: string;
  initial: TripDraft;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const validation = useBlurValidation((form) => tripDraftErrors(tripDraftFromForm(form)));
  const changes = useDirtyForm();
  const overview = (to: string) => tripPath(to, "overview");

  return (
    <section className="ec-panel edit-trip" aria-labelledby="edit-trip-title">
      <h2 id="edit-trip-title">Editar {tripName}</h2>
      <p className="edit-trip__hint">O nome é obrigatório. Os outros detalhes podem ser definidos depois.</p>
      <form className="trip-form" {...validation.formProps} {...changes.formProps} onSubmit={(event) => {
        event.preventDefault();
        if (!validation.validateAll(event.currentTarget)) return;
        const parsed = tripDraftSchema.safeParse(tripDraftFromForm(event.currentTarget));
        if (!parsed.success) return;
        setError("");
        startTransition(async () => {
          const result = await saveTripChanges(tripId, parsed.data);
          if (result.error) {
            setError(result.error);
            return;
          }
          // A rename changes the trip's address; the old one stops working.
          router.push(`${overview(result.slug ?? slug)}?salvo=1`);
          router.refresh();
        });
      }}>
        <TripFields idPrefix="edit-trip" initial={initial} errors={validation.errors} disabled={pending} />
        <FormFeedback error={error} />
        <div className="trip-form__actions">
          <LinkButton variant="secondary" href={overview(slug)}>Cancelar</LinkButton>
          <Button type="submit" loading={pending} disabled={!changes.dirty}>Salvar alterações</Button>
        </div>
      </form>
    </section>
  );
}
