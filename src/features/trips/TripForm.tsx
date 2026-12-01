"use client";

import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";

import { FieldError, errorProps } from "@/components/FieldError";
import { useBlurValidation } from "@/components/useBlurValidation";
import { Button, Card, Input } from "@/design-system";

import { tripDraftErrors, tripDraftFromForm, tripDraftSchema, type TripDraft } from "./trip";

type TripFormProps = {
  onClose: () => void;
  onCreate: (draft: TripDraft) => Promise<void>;
};

export function TripForm({ onClose, onCreate }: TripFormProps) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const validation = useBlurValidation((form) => tripDraftErrors(tripDraftFromForm(form)));
  const { errors } = validation;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!validation.validateAll(event.currentTarget)) return;
    const result = tripDraftSchema.safeParse(tripDraftFromForm(event.currentTarget));
    if (!result.success) return;

    setPending(true);
    setError("");

    try {
      await onCreate(result.data);
    } catch {
      setError("Não foi possível salvar a viagem. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) {
          onClose();
        }
      }}
    >
      <Card
        aria-labelledby="trip-form-title"
        aria-modal="true"
        className="trip-modal"
        padding="lg"
        role="dialog"
      >
        <div className="trip-modal__header">
          <div>
            <p className="eyebrow">UM NOVO CAPÍTULO</p>
            <h2 id="trip-form-title">Nova viagem ♡</h2>
          </div>

          <Button
            aria-label="Fechar formulário"
            onClick={onClose}
            size="sm"
            variant="ghost"
          >
            <X size={19} />
          </Button>
        </div>

        <p className="trip-modal__description">
          O nome é obrigatório. Você pode preencher os demais detalhes depois.
        </p>

        <form className="trip-form" onSubmit={handleSubmit} {...validation.formProps}>
          <div className="form-field">
            <label htmlFor="trip-name">Nome da viagem *</label>
            <Input
              autoFocus
              id="trip-name"
              maxLength={100}
              name="name"
              placeholder="Ex.: Encontrão 2027"
              required
              {...errorProps("trip-name-error", errors.name)}
            />
            <FieldError id="trip-name-error" message={errors.name} />
          </div>

          <div className="trip-form__dates">
            <div className="form-field">
              <label htmlFor="trip-start">Data de ida</label>
              <Input id="trip-start" name="startsAt" type="date" {...errorProps("trip-start-error", errors.startsAt)} />
              <FieldError id="trip-start-error" message={errors.startsAt} />
            </div>

            <div className="form-field">
              <label htmlFor="trip-end">Data de volta</label>
              <Input id="trip-end" name="endsAt" type="date" {...errorProps("trip-end-error", errors.endsAt)} />
              <FieldError id="trip-end-error" message={errors.endsAt} />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="trip-location">Local</label>
            <Input
              id="trip-location"
              maxLength={120}
              name="locationName"
              placeholder="Ex.: Sítio em Ibiúna, SP"
              {...errorProps("trip-location-error", errors.locationName)}
            />
            <FieldError id="trip-location-error" message={errors.locationName} />
          </div>

          <div className="form-field">
            <label htmlFor="trip-map">Link do mapa</label>
            <Input
              id="trip-map"
              name="mapUrl"
              placeholder="https://maps.google.com/..."
              type="url"
              {...errorProps("trip-map-error", errors.mapUrl)}
            />
            <FieldError id="trip-map-error" message={errors.mapUrl} />
          </div>

          {error && (
            <p className="trip-form__error" role="alert">
              {error}
            </p>
          )}

          <div className="trip-form__actions">
            <Button disabled={pending} onClick={onClose} type="button" variant="secondary">
              Cancelar
            </Button>

            <Button disabled={pending} type="submit">
              {pending ? "Salvando..." : "Criar viagem"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
