import { describe, expect, it } from "vitest";

import cities from "./brazil-cities.json";
import states from "./brazil-states.json";
import { citiesOf, isBrazilUf, locationError, matchSavedLocation } from "./locations";

const CAPITALS: Record<string, string> = {
  AC: "Rio Branco", AL: "Maceió", AM: "Manaus", AP: "Macapá", BA: "Salvador", CE: "Fortaleza",
  DF: "Brasília", ES: "Vitória", GO: "Goiânia", MA: "São Luís", MG: "Belo Horizonte",
  MS: "Campo Grande", MT: "Cuiabá", PA: "Belém", PB: "João Pessoa", PE: "Recife", PI: "Teresina",
  PR: "Curitiba", RJ: "Rio de Janeiro", RN: "Natal", RO: "Porto Velho", RR: "Boa Vista",
  RS: "Porto Alegre", SC: "Florianópolis", SE: "Aracaju", SP: "São Paulo", TO: "Palmas",
};

describe("Brazilian locations data", () => {
  it("lists the 27 states, each with its cities", () => {
    expect(states).toHaveLength(27);
    expect(Object.keys(cities).sort()).toEqual(states.map((state) => state.uf).sort());
    expect(Object.values(cities).flat()).toHaveLength(5571);
  });

  it("starts each state's cities with its capital", () => {
    for (const { uf } of states) expect(citiesOf(uf)[0]?.[0]).toBe(CAPITALS[uf]);
    expect(citiesOf("SP")[0]).toEqual(["São Paulo", "11"]);
  });

  it("gives every city a name and a two-digit DDD", () => {
    for (const { uf } of states) {
      for (const city of citiesOf(uf)) {
        expect(city).toEqual([expect.stringMatching(/\S/), expect.stringMatching(/^\d{2}$/)]);
      }
    }
  });

  it("orders the rest of each state's cities alphabetically", () => {
    const [, ...rest] = citiesOf("SP").map(([name]) => name);
    expect(rest).toEqual([...rest].sort(new Intl.Collator("pt-BR").compare));
    expect(citiesOf("SP").find(([name]) => name === "Campinas")).toEqual(["Campinas", "19"]);
  });

  it("knows only real UFs", () => {
    expect(isBrazilUf("RJ")).toBe(true);
    expect(isBrazilUf("rj")).toBe(false);
    expect(isBrazilUf("toString")).toBe(false);
    expect(citiesOf("XX")).toEqual([]);
  });
});

describe("locationError", () => {
  it.each([
    ["", ""],
    ["SP", ""],
    ["SP", "Campinas"],
    ["MG", "Belo Horizonte"],
  ])("accepts state %j and city %j", (state, city) => {
    expect(locationError(state, city)).toBe("");
  });

  it.each([
    ["São Paulo", "", "Escolha um estado da lista."],
    ["sp", "", "Escolha um estado da lista."],
    ["", "Campinas", "Escolha o estado antes da cidade."],
    ["RJ", "Campinas", "Escolha uma cidade do estado selecionado."],
    ["SP", "campinas", "Escolha uma cidade do estado selecionado."],
  ])("rejects state %j and city %j", (state, city, message) => {
    expect(locationError(state, city)).toBe(message);
  });
});

describe("matchSavedLocation", () => {
  it.each([
    [null, null, "", ""],
    ["SP", "São Paulo", "SP", "São Paulo"],
    ["sp", "sao paulo", "SP", "São Paulo"],
    [" São Paulo ", "  SÃO  PAULO ", "SP", "São Paulo"],
    ["Minas Gerais", "belo horizonte", "MG", "Belo Horizonte"],
    ["SP", "Sampa", "SP", ""],
    ["", "São Paulo", "", ""],
    ["Narnia", "Cair Paravel", "", ""],
  ])("maps saved %j / %j to %j / %j", (state, city, uf, name) => {
    expect(matchSavedLocation(state, city)).toEqual({ state: uf, city: name });
  });
});
