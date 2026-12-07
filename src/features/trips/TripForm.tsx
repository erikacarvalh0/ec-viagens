"use client";

import { useState, type FormEvent } from "react";

import { useBlurValidation } from "@/components/useBlurValidation";
import { FormFeedback } from "@/components/FormFeedback";
import { Button, Dialog } from "@/design-system";

import { TripFields } from "./TripFields";
import { tripDraftErrors, tripDraftFromForm, tripDraftSchema, type TripDraft } from "./trip";

type TripFormProps = {
  open: boolean;
  onClose: () => void;
  /** Resolves with a message to show when the trip cannot be created as filled in. */
  onCreate: (draft: TripDraft) => Promise<string | void>;
};

/** The "Nova viagem" dialog (layout 06). Only the name is required. */
export function TripForm({ open, onClose, onCreate }: TripFormProps) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const validation = useBlurValidation((form) => tripDraftErrors(tripDraftFromForm(form)));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validation.validateAll(event.currentTarget)) return;
    const result = tripDraftSchema.safeParse(tripDraftFromForm(event.currentTarget));
    if (!result.success) return;

    setPending(true);
    setError("");
    try {
      const refused = await onCreate(result.data);
      if (refused) setError(refused);
    } catch {
      setError("Não foi possível salvar a viagem. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => { if (!pending) onClose(); }}
      title="Nova viagem"
      description="O nome é obrigatório. Os outros detalhes podem ser definidos depois."
    >
      <form className="trip-form" onSubmit={handleSubmit} {...validation.formProps}>
        <TripFields idPrefix="trip" errors={validation.errors} disabled={pending} autoFocus />
        <FormFeedback error={error} />
        <div className="trip-form__actions">
          <Button disabled={pending} onClick={onClose} type="button" variant="secondary">Cancelar</Button>
          <Button loading={pending} type="submit">Criar viagem</Button>
        </div>
      </form>
    </Dialog>
  );
}
