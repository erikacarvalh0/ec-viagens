import { describe, expect, it } from "vitest";

import { findCity, searchCities, simplify } from "./city-search";
import { citiesOf } from "./locations";

const names = (uf: string, text: string) => searchCities(citiesOf(uf), text).map(([name]) => name);

describe("simplify", () => {
  it.each([
    ["São Paulo", "sao paulo"],
    ["  SÃO   PAULO ", "sao paulo"],
    ["Santa Bárbara d'Oeste", "santa barbara doeste"],
    ["Embu-Guaçu", "embu guacu"],
  ])("turns %j into %j", (value, expected) => {
    expect(simplify(value)).toBe(expected);
  });
});

describe("searchCities", () => {
  it("lists every city, capital first, for blank text", () => {
    expect(names("SP", " ")).toHaveLength(citiesOf("SP").length);
    expect(names("SP", "")[0]).toBe("São Paulo");
  });

  it("ignores case, accents and punctuation", () => {
    expect(names("RJ", "niteroi")).toEqual(["Niterói"]);
    expect(names("SP", "SANTA BARBARA DOESTE")).toEqual(["Santa Bárbara d'Oeste"]);
    expect(names("SP", "embu guacu")).toEqual(["Embu-Guaçu"]);
  });

  it("puts the exact name first, then names that start with the text, then names that contain it", () => {
    expect(names("SP", "campinas")[0]).toBe("Campinas");
    expect(names("SP", "campi").slice(0, 2)).toEqual(["Campina do Monte Alegre", "Campinas"]);
    const rio = names("RJ", "rio");
    expect(rio[0]).toBe("Rio de Janeiro");
    expect(rio.slice(-3)).toEqual(["Cabo Frio", "São José do Vale do Rio Preto", "Três Rios"]);
  });

  it("finds nothing for unknown text", () => {
    expect(names("SP", "cidade inventada")).toEqual([]);
    expect(searchCities([], "campinas")).toEqual([]);
  });
});

describe("findCity", () => {
  it("matches a full name ignoring case and accents", () => {
    expect(findCity(citiesOf("SP"), "sao jose dos campos")).toEqual(["São José dos Campos", "12"]);
    expect(findCity(citiesOf("SP"), "campi")).toBeUndefined();
    expect(findCity(citiesOf("SP"), "  ")).toBeUndefined();
  });
});
