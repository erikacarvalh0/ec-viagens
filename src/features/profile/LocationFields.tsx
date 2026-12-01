"use client";

import { useEffect, useId, useState } from "react";

import { Button, Input, Select } from "@/design-system";

import states from "./brazil-states.json";
import type { BrazilCity } from "./locations";
import { BRAZIL_DDI, digitsOnly, onlyPrefix, submittedWhatsapp, whatsappWithDdd } from "./whatsapp";

type CityList = { uf: string; status: "loading" | "ready" | "error"; cities: BrazilCity[] };

/**
 * State and city chosen from lists (the state's cities come from
 * /api/locations/<UF>, capital first) and the WhatsApp number, which starts
 * with Brazil's DDI and takes the city's DDD. Submits `state` (UF), `city`
 * and `whatsapp` (digits) with the parent form.
 */
export function LocationFields({
  initial,
  required = false,
  disabled = false,
}: {
  initial: { state: string; city: string; whatsapp: string };
  required?: boolean;
  disabled?: boolean;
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
  // Until the list arrives, the saved city stays selectable so the form still sends it.
  const options: BrazilCity[] = status === "ready" ? list!.cities : city ? [[city, ""]] : [];
  const placeholder = !uf
    ? "Escolha o estado primeiro"
    : status === "loading" && !city ? "Carregando cidades..." : "Selecione a cidade";

  return (
    <>
      <div className="form-field">
        <label htmlFor={`${id}-state`}>Estado</label>
        <Select
          id={`${id}-state`}
          name="state"
          value={uf}
          required={required}
          disabled={disabled}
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
      </div>
      <div className="form-field">
        <label htmlFor={`${id}-city`}>Cidade</label>
        <Select
          id={`${id}-city`}
          name="city"
          value={city}
          required={required}
          disabled={disabled || options.length === 0}
          onChange={(event) => {
            const name = event.target.value;
            setCity(name);
            const ddd = options.find(([option]) => option === name)?.[1];
            if (ddd) setWhatsapp((number) => whatsappWithDdd(number, ddd));
          }}
        >
          <option value="">{placeholder}</option>
          {options.map(([name]) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </Select>
        {uf && status === "error" && (
          <small role="alert">
            Não foi possível carregar as cidades.{" "}
            <Button type="button" variant="ghost" size="sm" onClick={() => setAttempt((count) => count + 1)}>
              Tentar de novo
            </Button>
          </small>
        )}
      </div>
      <div className="form-field">
        <label htmlFor={`${id}-whatsapp`}>WhatsApp</label>
        <Input
          id={`${id}-whatsapp`}
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          maxLength={15}
          value={whatsapp}
          required={required}
          disabled={disabled}
          aria-describedby={`${id}-whatsapp-hint`}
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
        <small id={`${id}-whatsapp-hint`} className="muted">
          Só números, com DDI e DDD. O 55 do Brasil já vem preenchido, e o DDD segue a cidade escolhida.
        </small>
      </div>
    </>
  );
}
