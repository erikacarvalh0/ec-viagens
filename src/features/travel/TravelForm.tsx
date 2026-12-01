"use client";

import { startTransition, useActionState } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { SubmitButton } from "@/components/SubmitButton";
import { Card, Input, Select } from "@/design-system";
import { LocationFields } from "@/features/profile/LocationFields";

import { saveTravelDetails } from "./actions";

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

const fields = [
  { name: "outboundAt", label: "Data de ida", type: "date" },
  { name: "outboundOrigin", label: "Origem da ida", type: "text" },
  { name: "returnAt", label: "Data de volta", type: "date" },
  { name: "returnOrigin", label: "Origem da volta", type: "text" },
  { name: "transportMode", label: "Meio de transporte", type: "text" },
] as const;

const choices = [
  { name: "needsRide", label: "Preciso de carona" },
  { name: "interestedVan", label: "Tenho interesse em van" },
  { name: "shareUber", label: "Quero compartilhar Uber" },
  { name: "offersRide", label: "Ofereço carona" },
  { name: "rideOutbound", label: "Ofereço carona na ida" },
  { name: "rideReturn", label: "Ofereço carona na volta" },
] as const;

export function TravelForm({
  tripId,
  isAdmin,
  profile,
}: {
  tripId: string;
  isAdmin: boolean;
  profile: TravelProfile;
}) {
  const action = saveTravelDetails.bind(null, tripId);
  const [state, formAction] = useActionState(action, { error: "" });

  return (
    <Card padding="lg">
      <h2>Minhas informações de viagem</h2>
      {isAdmin && <p>Como administradora, seus dados de viagem são opcionais.</p>}
      <form
        action={formAction}
        className="travel-form"
        // React resets a form after its action, which would also clear the
        // state and city lists and, on an error, everything typed. Submitting
        // in a transition keeps the fields; the button still shows it is saving.
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          startTransition(() => formAction(formData));
        }}
      >
        <LocationFields
          initial={{ state: profile.state, city: profile.city, whatsapp: profile.whatsapp }}
          required={!isAdmin}
        />
        {fields.map((field) => (
          <label key={field.name}>
            {field.label}
            <Input
              defaultValue={profile[field.name]}
              name={field.name}
              required={!isAdmin}
              type={field.type}
            />
          </label>
        ))}

        {(["outbound", "return"] as const).map((direction) => (
          <label key={direction}>
            {direction === "outbound" ? "Período de ida" : "Período de volta"}
            <Select
              defaultValue={profile[`${direction}Period`]}
              name={`${direction}Period`}
              required={!isAdmin}
            >
              <option value="">Selecione</option>
              <option value="MORNING">Manhã</option>
              <option value="AFTERNOON">Tarde</option>
              <option value="EVENING">Noite</option>
            </Select>
          </label>
        ))}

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
        </fieldset>

        <FormFeedback error={state.error} success={state.success && "Informações salvas!"} />
        <SubmitButton pendingLabel="Salvando...">Salvar informações</SubmitButton>
      </form>
    </Card>
  );
}
