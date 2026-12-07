"use client";

import { useState, type ChangeEvent } from "react";

import { FieldError, errorProps } from "@/components/FieldError";
import { ColorPicker, Input, type InputProps } from "@/design-system";
import { LocationFields } from "@/features/profile/LocationFields";

import type { TripDraft } from "./trip";

type TripFieldsProps = {
  /** Prefix of the inputs' ids, unique on the page. */
  idPrefix: string;
  initial?: Partial<TripDraft>;
  errors: Partial<Record<keyof TripDraft, string>>;
  disabled?: boolean;
  autoFocus?: boolean;
};

/** The fields of EC/TripForm, shared by the new-trip dialog and the edit page. */
export function TripFields({ idPrefix, initial = {}, errors, disabled, autoFocus }: TripFieldsProps) {
  // The map link only makes sense once there is a place to point to.
  const [place, setPlace] = useState({ locationName: initial.locationName ?? "", address: initial.address ?? "" });
  const showMap = Boolean(place.locationName.trim() || place.address.trim() || initial.mapUrl || errors.mapUrl);
  const trackPlace = (name: "locationName" | "address") => ({
    onChange: (event: ChangeEvent<HTMLInputElement>) => setPlace((current) => ({ ...current, [name]: event.target.value })),
  });
  const field = (name: keyof TripDraft, label: string, props: InputProps = {}) => {
    const id = `${idPrefix}-${name}`;
    return (
      <div className="form-field">
        <label htmlFor={id}>{label}</label>
        <Input
          id={id}
          name={name}
          defaultValue={initial[name] ?? ""}
          disabled={disabled}
          {...props}
          {...errorProps(`${id}-error`, errors[name])}
        />
        <FieldError id={`${id}-error`} message={errors[name]} />
      </div>
    );
  };

  return (
    <>
      {field("name", "Nome da viagem *", { required: true, maxLength: 100, autoFocus, placeholder: "Ex.: Encontrão 2027" })}
      <div className="trip-form__dates">
        {field("startsAt", "Data de ida", { type: "date" })}
        {field("endsAt", "Data de retorno", { type: "date" })}
      </div>
      {field("locationName", "Destino", { maxLength: 120, placeholder: "Ex.: Ibiúna, SP", ...trackPlace("locationName") })}
      <div className="trip-form__pair">
        <LocationFields
          initial={{ state: initial.state ?? "", city: initial.city ?? "" }}
          whatsapp={false}
          disabled={disabled}
          errors={{ ...(errors.state ? { state: errors.state } : {}), ...(errors.city ? { city: errors.city } : {}) }}
        />
      </div>
      {field("address", "Endereço", { maxLength: 200, placeholder: "Ex.: Estrada dos Ipês, 120 · Ibiúna, SP", ...trackPlace("address") })}
      {showMap && field("mapUrl", "Link do mapa", { type: "url", placeholder: "https://maps.google.com/..." })}
      {field("whatsappGroupUrl", "Grupo no WhatsApp", { type: "url", placeholder: "https://chat.whatsapp.com/..." })}
      <div className="form-field">
        <label htmlFor={`${idPrefix}-themeColor`}>Cor da viagem</label>
        <small id={`${idPrefix}-theme-hint`} className="muted">Personalize a identidade visual da viagem ou mantenha as cores do vamos juntas.</small>
        <ColorPicker
          id={`${idPrefix}-themeColor`}
          name="themeColor"
          initial={initial.themeColor}
          disabled={disabled}
          invalid={Boolean(errors.themeColor)}
          describedBy={`${idPrefix}-theme-hint${errors.themeColor ? ` ${idPrefix}-themeColor-error` : ""}`}
        />
        <FieldError id={`${idPrefix}-themeColor-error`} message={errors.themeColor} />
      </div>
    </>
  );
}
