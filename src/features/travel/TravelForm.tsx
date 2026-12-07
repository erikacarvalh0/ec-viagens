"use client";

import { startTransition, useActionState, useRef, useState } from "react";

import { FieldError, errorProps } from "@/components/FieldError";
import { FormFeedback } from "@/components/FormFeedback";
import { InfoTip } from "@/components/InfoTip";
import { SubmitButton } from "@/components/SubmitButton";
import { useDirtyForm } from "@/components/useDirtyForm";
import { useBlurValidation } from "@/components/useBlurValidation";
import { Checkbox, Input, Select } from "@/design-system";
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

/** Choices that hold for the whole trip; only a ride offer is chosen per leg. */
const choices = [
  { name: "needsRide", label: "Preciso de carona" },
  { name: "shareUber", label: "Quero compartilhar Uber" },
  { name: "interestedVan", label: "Tenho interesse em van" },
] as const;

const legs = [
  { direction: "outbound", leg: "ida", title: "Sua ida", ride: "rideOutbound", offer: "Ofereço carona na ida" },
  { direction: "return", leg: "volta", title: "Seu retorno", ride: "rideReturn", offer: "Ofereço carona no retorno" },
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
  saved = false,
}: {
  tripId: string;
  isAdmin: boolean;
  profile: TravelProfile;
  /** Where the trip goes; it fills the return's origin until one is saved. */
  tripLocation: string;
  /** The person already saved their transport: saving again needs a change. */
  saved?: boolean;
}) {
  const action = saveTravelDetails.bind(null, tripId);
  const [state, formAction] = useActionState(action, { error: "" });
  // A save takes the current values as the new starting point.
  const changes = useDirtyForm(state.success ? state : null);
  const editing = saved || Boolean(state.success);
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
  const transportMode = transport.choice === OTHER_TRANSPORT ? transport.other.trim() : transport.choice;
  const transportError = errors.transportMode && transport.choice === OTHER_TRANSPORT
    ? "Escreva qual é o meio de transporte."
    : errors.transportMode;

  return (
    <form
      className="travel-form"
      {...validation.formProps}
      {...changes.formProps}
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
      <div className="travel-form__row">
        {legs.map(({ direction, leg, title, ride, offer }) => {
          const date = `${direction}At` as const;
          const period = `${direction}Period` as const;
          const origin = `${direction}Origin` as const;
          // Short visible labels, as in the layout; the leg completes the name read aloud.
          const hidden = <span className="ec-visually-hidden"> de {leg}</span>;
          return (
            <section key={direction} className="ec-panel travel-form__card" aria-labelledby={`travel-${direction}-title`}>
              <h2 id={`travel-${direction}-title`}>{title}</h2>
              <div className="form-field">
                <label htmlFor={`travel-${date}`}>Data{hidden}{mark}</label>
                <Input id={`travel-${date}`} name={date} type="date" defaultValue={profile[date]} required={required}
                  {...errorProps(`travel-${date}-error`, errors[date])} />
                <FieldError id={`travel-${date}-error`} message={errors[date]} />
              </div>
              <div className="form-field">
                <label htmlFor={`travel-${period}`}>Período{hidden}{mark}</label>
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
                  <label htmlFor={`travel-${origin}`}>Origem<span className="ec-visually-hidden"> da {leg}</span>{mark}</label>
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
              <Checkbox defaultChecked={profile.offersRide && profile[ride]} name={ride}>{offer}</Checkbox>
            </section>
          );
        })}
      </div>

      <div className="travel-form__row">
        <section className="ec-panel travel-form__card" aria-labelledby="travel-preferences-title">
          <h2 id="travel-preferences-title">Preferências</h2>
          <div className="form-field">
            <label htmlFor="travel-transport">Modalidade{mark}</label>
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
                <label htmlFor="travel-transport-other">Qual modalidade?{mark}</label>
                <Input id="travel-transport-other" data-field="transportMode" maxLength={160} required={required}
                  value={transport.other}
                  onChange={(event) => setTransport((current) => ({ ...current, other: event.target.value }))}
                  {...errorProps("travel-transport-error", transportError)} />
              </>
            )}
            <input type="hidden" name="transportMode" value={transportMode} />
            <FieldError id="travel-transport-error" message={transportError} />
          </div>
          <fieldset className="travel-form__choices">
            <legend>Para a ida e o retorno</legend>
            {choices.map((choice) => (
              <Checkbox key={choice.name} defaultChecked={profile[choice.name]} name={choice.name}>
                {choice.label}
              </Checkbox>
            ))}
          </fieldset>
        </section>

        <section className="ec-panel travel-form__card" aria-labelledby="travel-contact-title">
          <h2 id="travel-contact-title">Seu contato</h2>
          <LocationFields
            initial={{ state: profile.state, city: profile.city, whatsapp: profile.whatsapp }}
            required={required}
            errors={errors}
            onCityPick={(city) => {
              if (originFollowsCity.current) setOrigins((current) => ({ ...current, outbound: city }));
            }}
          />
        </section>
      </div>

      <p className="travel-form__note">
        {isAdmin ? "Como administradora, seus dados de viagem são opcionais." : "Campos com * são obrigatórios."}
      </p>
      <FormFeedback trigger={state} error={state.error} success={state.success && "Informações salvas!"} />
      <SubmitButton className="travel-form__submit" pendingLabel="Salvando..." disabled={editing && !changes.dirty}>Salvar meu transporte</SubmitButton>
    </form>
  );
}
