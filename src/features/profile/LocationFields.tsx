"use client";

import { useEffect, useId, useState } from "react";

import { FieldError } from "@/components/FieldError";
import { Button, Input, Select } from "@/design-system";

import states from "./brazil-states";
import { CityField } from "./CityField";
import type { BrazilCity } from "./locations";
import { BRAZIL_DDI, digitsOnly, onlyPrefix, submittedWhatsapp, whatsappWithDdd } from "./whatsapp";

type CityList = { uf: string; status: "loading" | "ready" | "error"; cities: BrazilCity[] };

/**
 * The state chosen from a list, then a search over its cities (which come
 * from /api/locations/<UF>, capital first), and the WhatsApp number, which
 * starts with Brazil's DDI and takes the city's DDD. Submits `state` (UF),
 * `city` and `whatsapp` (digits) with the parent form. Without `whatsapp`
 * (a trip's place), only the state and city.
 */
export function LocationFields({
  initial,
  required = false,
  disabled = false,
  errors = {},
  onCityPick,
  whatsapp: withWhatsapp = true,
}: {
  initial: { state: string; city: string; whatsapp?: string };
  required?: boolean;
  disabled?: boolean;
  /** Messages for `state`, `city` and `whatsapp`, from the form's validation. */
  errors?: Record<string, string>;
  /** Called with the city's name when one is chosen from the list or matched. */
  onCityPick?: (name: string) => void;
  /** Also ask for the WhatsApp number (the profile and travel forms). */
  whatsapp?: boolean;
}) {
  const id = useId();
  const [uf, setUf] = useState(initial.state);
  const [city, setCity] = useState(initial.city);
  const [whatsapp, setWhatsapp] = useState(initial.whatsapp || BRAZIL_DDI);
  const [list, setList] = useState<CityList | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uf) return;
    let current = true;
    setList({ uf, status: "loading", cities: [] });
    fetch(`/api/locations/${uf}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const { cities } = (await response.json()) as { cities: BrazilCity[] };
        if (current) setList({ uf, status: "ready", cities });
      })
      .catch(() => {
        if (current) setList({ uf, status: "error", cities: [] });
      });
    return () => {
      current = false;
    };
  }, [uf, attempt]);

  const status = list?.uf === uf ? list.status : "loading";
  const cities = status === "ready" ? list!.cities : [];
  const placeholder = !uf
    ? "Escolha o estado primeiro"
    : status === "ready" ? "Digite para buscar a cidade" : "Carregando cidades...";
  const mark = required ? " *" : "";
  const errorId = (field: string) => `${id}-${field}-error`;

  return (
    <>
      <div className="form-field">
        <label htmlFor={`${id}-state`}>Estado{mark}</label>
        <Select
          id={`${id}-state`}
          name="state"
          value={uf}
          required={required}
          disabled={disabled}
          aria-invalid={errors.state ? true : undefined}
          aria-describedby={errors.state ? errorId("state") : undefined}
          onChange={(event) => {
            setUf(event.target.value);
            setCity("");
          }}
        >
          <option value="">Selecione o estado</option>
          {states.map((state) => (
            <option key={state.uf} value={state.uf}>{state.name}</option>
          ))}
        </Select>
        <FieldError id={errorId("state")} message={errors.state} />
      </div>
      <div className="form-field">
        <label htmlFor={`${id}-city`}>Cidade{mark}</label>
        <CityField
          id={`${id}-city`}
          cities={cities}
          value={city}
          placeholder={placeholder}
          required={required}
          disabled={disabled || !uf}
          // Read-only, not disabled, while the cities load: the saved city is still sent.
          readOnly={status !== "ready"}
          invalid={Boolean(errors.city)}
          describedBy={errors.city ? errorId("city") : undefined}
          onChange={setCity}
          onPick={([name, ddd]) => {
            setCity(name);
            setWhatsapp((number) => whatsappWithDdd(number, ddd));
            onCityPick?.(name);
          }}
        />
        <FieldError id={errorId("city")} message={errors.city} />
        {uf && status === "error" && (
          <small role="alert">
            Não foi possível carregar as cidades.{" "}
            <Button type="button" variant="ghost" size="sm" onClick={() => setAttempt((count) => count + 1)}>
              Tentar de novo
            </Button>
          </small>
        )}
      </div>
      {withWhatsapp && <div className="form-field">
        <label htmlFor={`${id}-whatsapp`}>WhatsApp{mark}</label>
        <Input
          id={`${id}-whatsapp`}
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          maxLength={15}
          value={whatsapp}
          required={required}
          disabled={disabled}
          // The hidden input below sends the number; validation reports it as `whatsapp`.
          data-field="whatsapp"
          invalid={Boolean(errors.whatsapp)}
          aria-describedby={errors.whatsapp ? `${errorId("whatsapp")} ${id}-whatsapp-hint` : `${id}-whatsapp-hint`}
          // Typing continues after the DDI and DDD the form filled in, instead of
          // before them or over them. Runs after the browser places the caret.
          onFocus={(event) => {
            const input = event.currentTarget;
            if (!onlyPrefix(input.value)) return;
            setTimeout(() => input.setSelectionRange(input.value.length, input.value.length));
          }}
          onChange={(event) => setWhatsapp(digitsOnly(event.target.value))}
        />
        <input type="hidden" name="whatsapp" value={submittedWhatsapp(whatsapp)} />
        <FieldError id={errorId("whatsapp")} message={errors.whatsapp} />
        <small id={`${id}-whatsapp-hint`} className="muted">
          Só números, com DDI e DDD. O 55 do Brasil já vem preenchido, e o DDD segue a cidade escolhida.
        </small>
      </div>}
    </>
  );
}
