"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { FormFeedback } from "@/components/FormFeedback";
import { useBlurValidation } from "@/components/useBlurValidation";
import { Button } from "@/design-system";

import { saveTripChanges } from "./editing";
import { TripFields } from "./TripFields";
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
      <TripFields idPrefix="edit-trip" initial={initial} errors={errors} disabled={pending} />
      <FormFeedback error={error} success={message} />
      <Button type="submit" loading={pending}>Salvar alterações</Button>
    </form>
  );
}
