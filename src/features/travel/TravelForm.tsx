"use client";

import { Fragment, startTransition, useActionState, useRef, useState } from "react";

import { FieldError, errorProps } from "@/components/FieldError";
import { FormFeedback } from "@/components/FormFeedback";
import { InfoTip } from "@/components/InfoTip";
import { SubmitButton } from "@/components/SubmitButton";
import { useBlurValidation } from "@/components/useBlurValidation";
import { Card, Input, Select } from "@/design-system";
import { LocationFields } from "@/features/profile/LocationFields";

import { saveTravelDetails } from "./actions";
import { OTHER_TRANSPORT, TRANSPORT_MODES, travelFormErrors } from "./schema";

type TravelProfile = {
  city: string;
  state: string;
  whatsapp: string;
  outboundAt: string;
  outboundPeriod: string;
  outboundOrigin: string;
  returnAt: string;
  returnPeriod: string;
  returnOrigin: string;
  transportMode: string;
  needsRide: boolean;
  interestedVan: boolean;
  shareUber: boolean;
  offersRide: boolean;
  rideOutbound: boolean;
  rideReturn: boolean;
};

const choices = [
  { name: "needsRide", label: "Preciso de carona" },
  { name: "interestedVan", label: "Tenho interesse em van" },
  { name: "shareUber", label: "Quero compartilhar Uber" },
] as const;

const rideLegs = [
  { name: "rideOutbound", label: "Na ida" },
  { name: "rideReturn", label: "Na volta" },
] as const;

const legs = [
  { direction: "outbound", leg: "ida" },
  { direction: "return", leg: "volta" },
] as const;

/** A saved transport is one of the options, or the text typed under "Outros". */
function initialTransport(saved: string) {
  return !saved || (TRANSPORT_MODES as readonly string[]).includes(saved)
    ? { choice: saved, other: "" }
    : { choice: OTHER_TRANSPORT, other: saved };
}

export function TravelForm({
  tripId,
  isAdmin,
  profile,
  tripLocation,
}: {
  tripId: string;
  isAdmin: boolean;
  profile: TravelProfile;
  /** Where the trip goes; it fills the return's origin until one is saved. */
  tripLocation: string;
}) {
  const action = saveTravelDetails.bind(null, tripId);
  const [state, formAction] = useActionState(action, { error: "" });
  const validation = useBlurValidation((form) => travelFormErrors(new FormData(form), isAdmin));
  const { errors } = validation;
  const required = !isAdmin;
  const mark = required ? " *" : "";

  // The outbound origin starts as the person's city, and follows the city
  // field until it is saved or edited.
  const [origins, setOrigins] = useState({
    outbound: profile.outboundOrigin || profile.city,
    return: profile.returnOrigin || tripLocation,
  });
  const originFollowsCity = useRef(!profile.outboundOrigin);
  const [transport, setTransport] = useState(() => initialTransport(profile.transportMode));
  const [offersRide, setOffersRide] = useState(profile.offersRide);
  const transportMode = transport.choice === OTHER_TRANSPORT ? transport.other.trim() : transport.choice;
  const transportError = errors.transportMode && transport.choice === OTHER_TRANSPORT
    ? "Escreva qual é o meio de transporte."
    : errors.transportMode;

  return (
    <Card padding="lg">
      <h2>Minhas informações de viagem</h2>
      {isAdmin
        ? <p>Como administradora, seus dados de viagem são opcionais.</p>
        : <p className="muted">Campos com * são obrigatórios.</p>}
      <form
        className="travel-form"
        {...validation.formProps}
        // React resets a form after its action, which would also clear the
        // state and city lists and, on an error, everything typed. Submitting
        // in a transition keeps the fields; the button still shows it is saving.
        onSubmit={(event) => {
          event.preventDefault();
          if (!validation.validateAll(event.currentTarget)) return;
          const formData = new FormData(event.currentTarget);
          startTransition(() => formAction(formData));
        }}
      >
        <LocationFields
          initial={{ state: profile.state, city: profile.city, whatsapp: profile.whatsapp }}
          required={required}
          errors={errors}
          onCityPick={(city) => {
            if (originFollowsCity.current) setOrigins((current) => ({ ...current, outbound: city }));
          }}
        />

        {legs.map(({ direction, leg }) => {
          const date = `${direction}At` as const;
          const period = `${direction}Period` as const;
          const origin = `${direction}Origin` as const;
          return (
            <Fragment key={direction}>
              <div className="form-field">
                <label htmlFor={`travel-${date}`}>Data de {leg}{mark}</label>
                <Input id={`travel-${date}`} name={date} type="date" defaultValue={profile[date]} required={required}
                  {...errorProps(`travel-${date}-error`, errors[date])} />
                <FieldError id={`travel-${date}-error`} message={errors[date]} />
              </div>
              <div className="form-field">
                <label htmlFor={`travel-${period}`}>Período de {leg}{mark}</label>
                <Select id={`travel-${period}`} name={period} defaultValue={profile[period]} required={required}
                  aria-invalid={errors[period] ? true : undefined}
                  aria-describedby={errors[period] ? `travel-${period}-error` : undefined}>
                  <option value="">Selecione</option>
                  <option value="MORNING">Manhã</option>
                  <option value="AFTERNOON">Tarde</option>
                  <option value="EVENING">Noite</option>
                </Select>
                <FieldError id={`travel-${period}-error`} message={errors[period]} />
              </div>
              <div className="form-field form-field--tip">
                <span className="form-field__label-row">
                  <label htmlFor={`travel-${origin}`}>Origem da {leg}{mark}</label>
                  <InfoTip label={`Sobre a origem da ${leg}`}>
                    Deixe aqui o aeroporto ou a rodoviária da sua passagem de {leg}.
                  </InfoTip>
                </span>
                <Input id={`travel-${origin}`} name={origin} maxLength={160} required={required}
                  value={origins[direction]}
                  onChange={(event) => {
                    if (direction === "outbound") originFollowsCity.current = false;
                    setOrigins((current) => ({ ...current, [direction]: event.target.value }));
                  }}
                  {...errorProps(`travel-${origin}-error`, errors[origin])} />
                <FieldError id={`travel-${origin}-error`} message={errors[origin]} />
              </div>
            </Fragment>
          );
        })}

        <div className="form-field">
          <label htmlFor="travel-transport">Meio de transporte até o local{mark}</label>
          <Select id="travel-transport" data-field="transportMode" value={transport.choice} required={required}
            aria-invalid={transportError && transport.choice !== OTHER_TRANSPORT ? true : undefined}
            aria-describedby={transportError ? "travel-transport-error" : undefined}
            onChange={(event) => setTransport((current) => ({ ...current, choice: event.target.value }))}>
            <option value="">Selecione</option>
            {TRANSPORT_MODES.map((mode) => <option key={mode} value={mode}>{mode}</option>)}
            <option value={OTHER_TRANSPORT}>{OTHER_TRANSPORT}</option>
          </Select>
          {transport.choice === OTHER_TRANSPORT && (
            <>
              <label htmlFor="travel-transport-other">Qual meio de transporte?{mark}</label>
              <Input id="travel-transport-other" data-field="transportMode" maxLength={160} required={required}
                value={transport.other}
                onChange={(event) => setTransport((current) => ({ ...current, other: event.target.value }))}
                {...errorProps("travel-transport-error", transportError)} />
            </>
          )}
          <input type="hidden" name="transportMode" value={transportMode} />
          <FieldError id="travel-transport-error" message={transportError} />
        </div>

        <fieldset>
          <legend>Transporte e caronas</legend>
          {choices.map((choice) => (
            <label key={choice.name}>
              <input
                defaultChecked={profile[choice.name]}
                name={choice.name}
                type="checkbox"
              />
              {choice.label}
            </label>
          ))}
          <label>
            <input
              checked={offersRide}
              name="offersRide"
              type="checkbox"
              onChange={(event) => setOffersRide(event.target.checked)}
            />
            Ofereço carona
          </label>
          {offersRide && (
            // Its error waits until the legs were visited or the form was sent,
            // so it does not show while the person is about to choose one.
            <fieldset className="travel-form__legs" aria-describedby={errors.rideLegs ? "travel-rideLegs-error" : undefined}>
              <legend>Em quais trechos?{mark}</legend>
              {rideLegs.map((leg) => (
                <label key={leg.name}>
                  <input defaultChecked={profile[leg.name]} name={leg.name} data-field="rideLegs" type="checkbox" />
                  {leg.label}
                </label>
              ))}
              <FieldError id="travel-rideLegs-error" message={errors.rideLegs} />
            </fieldset>
          )}
        </fieldset>

        <FormFeedback error={state.error} success={state.success && "Informações salvas!"} />
        <SubmitButton pendingLabel="Salvando...">Salvar informações</SubmitButton>
      </form>
    </Card>
  );
}
