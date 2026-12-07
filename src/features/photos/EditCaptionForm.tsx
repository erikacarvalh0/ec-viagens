"use client";

import { useState, useTransition } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { Button, Input } from "@/design-system";

import { updatePhotoCaption } from "./captions";

export function EditCaptionForm({
  tripId,
  photoId,
  initialCaption,
}: {
  tripId: string;
  photoId: string;
  initialCaption: string;
}) {
  const [caption, setCaption] = useState(initialCaption);
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ error?: string; success?: boolean } | null>(null);

  return (
    <div className="photo-caption">
      {!editing ? (
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(true)}>
          Editar legenda
        </Button>
      ) : (
        <form className="photo-caption__form" onSubmit={(event) => {
          event.preventDefault();
          startTransition(async () => {
            const outcome = await updatePhotoCaption(tripId, photoId, caption);
            setResult(outcome);
            if (outcome.success) setEditing(false);
          });
        }}>
          <div className="form-field">
            <label htmlFor={`caption-${photoId}`}>Legenda</label>
            <Input
              id={`caption-${photoId}`}
              type="text"
              value={caption}
              maxLength={200}
              onChange={(event) => setCaption(event.target.value)}
            />
          </div>
          <div className="photo-caption__actions">
          <Button type="submit" size="sm" disabled={pending || caption === initialCaption}>
            {pending ? "Salvando..." : "Salvar legenda"}
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => {
            setCaption(initialCaption);
            setEditing(false);
          }}>
            Cancelar
          </Button>
          </div>
        </form>
      )}
      <FormFeedback trigger={result} error={result?.error} success={Boolean(result?.success) && "Legenda atualizada."} />
    </div>
  );
}
