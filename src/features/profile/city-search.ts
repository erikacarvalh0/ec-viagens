import type { BrazilCity } from "./locations";

/**
 * Text for comparisons that ignore case, accents and punctuation: "Santa
 * Bárbara d'Oeste" and "santa barbara doeste" both become
 * "santa barbara doeste", and "Embu-Guaçu" becomes "embu guacu".
 */
export function simplify(value: string) {
  return value
    .normalize("NFD")
    // Combining accents, split from their letters by NFD (ã, ç, é...).
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * The cities matching the typed text: the exact name first, then names that
 * start with it, then names that contain it, each group in the list's order
 * (capital first). Blank text matches every city.
 */
export function searchCities(cities: BrazilCity[], text: string): BrazilCity[] {
  const query = simplify(text);
  if (!query) return cities;
  const exact: BrazilCity[] = [];
  const starts: BrazilCity[] = [];
  const contains: BrazilCity[] = [];
  for (const city of cities) {
    const name = simplify(city[0]);
    if (name === query) exact.push(city);
    else if (name.startsWith(query)) starts.push(city);
    else if (name.includes(query)) contains.push(city);
  }
  return [...exact, ...starts, ...contains];
}

/** The city with exactly this name, ignoring case, accents and punctuation. */
export function findCity(cities: BrazilCity[], text: string): BrazilCity | undefined {
  const query = simplify(text);
  return query ? cities.find(([name]) => simplify(name) === query) : undefined;
}
