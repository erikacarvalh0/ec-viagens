// Generates the Brazilian states and cities used by the profile and travel
// forms: src/features/profile/brazil-states.json and brazil-cities.json.
//
// Source: github.com/kelvins/municipios-brasileiros (MIT License, data from
// IBGE and Anatel; see src/features/profile/brazil-locations.LICENSE),
// pinned to one commit so the output is reproducible.
// Each state's cities start with its capital, then follow in pt-BR order;
// every city carries its phone area code (DDD).
//
// Run: node scripts/generate-brazil-locations.mjs

import { writeFile } from "node:fs/promises";

const COMMIT = "503e2f70bbf1b4b7ec0b1f68b09086ccc38fe861";
const BASE = `https://raw.githubusercontent.com/kelvins/municipios-brasileiros/${COMMIT}/csv`;
const OUT = new URL("../src/features/profile/", import.meta.url);

/** Rows of a CSV file as objects, keyed by the header. Handles quoted fields. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(field); field = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field); field = "";
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
    } else field += char;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...data] = rows;
  return data.map((values) => Object.fromEntries(header.map((key, index) => [key.trim(), values[index]?.trim() ?? ""])));
}

async function download(name) {
  const response = await fetch(`${BASE}/${name}`);
  if (!response.ok) throw new Error(`Download of ${name} failed (HTTP ${response.status}).`);
  return parseCsv((await response.text()).replace(/^﻿/, ""));
}

const collator = new Intl.Collator("pt-BR");
const [states, cities] = await Promise.all([download("estados.csv"), download("municipios.csv")]);
const ufByCode = new Map(states.map((state) => [state.codigo_uf, state.uf]));

const byUf = {};
for (const state of [...states].sort((a, b) => a.uf.localeCompare(b.uf))) byUf[state.uf] = [];
for (const city of cities) {
  const uf = ufByCode.get(city.codigo_uf);
  if (!uf || !/^\d{2}$/.test(city.ddd)) throw new Error(`Unexpected row for ${city.nome}.`);
  byUf[uf].push({ name: city.nome, ddd: city.ddd, capital: city.capital === "1" });
}
for (const [uf, list] of Object.entries(byUf)) {
  if (list.filter((city) => city.capital).length !== 1) throw new Error(`${uf} must have exactly one capital.`);
  list.sort((a, b) => Number(b.capital) - Number(a.capital) || collator.compare(a.name, b.name));
}

const stateList = states
  .map((state) => ({ uf: state.uf, name: state.nome }))
  .sort((a, b) => collator.compare(a.name, b.name));

// One state per line keeps diffs readable.
const cityLines = Object.entries(byUf).map(([uf, list]) =>
  `  ${JSON.stringify(uf)}: ${JSON.stringify(list.map((city) => [city.name, city.ddd]))}`);

await writeFile(new URL("brazil-states.json", OUT), `${JSON.stringify(stateList, null, 2)}\n`);
await writeFile(new URL("brazil-cities.json", OUT), `{\n${cityLines.join(",\n")}\n}\n`);
console.log(`${stateList.length} states and ${cities.length} cities written.`);
