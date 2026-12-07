import { describe, expect, it } from "vitest";

import { filterRows, type FilterableRow } from "./ChargesTable";

const row = (key: string, text: string, status: string, plan: string): FilterableRow => ({ key, cells: [], filter: { text, status, plan } });
const rows = [
  row("a", "Hospedagem · 1ª parcela João Lima", "Paga", "Hospedagem"),
  row("b", "Hospedagem · 2ª parcela João Lima", "Pendente", "Hospedagem"),
  row("c", "Transfer Ana Souza", "Vencida", "Transfer"),
];
const keys = (filters: Partial<{ search: string; status: string; plan: string }>) =>
  filterRows(rows, { search: "", status: "", plan: "", ...filters }).map((item) => item.key);

describe("charge filters", () => {
  it("shows every row without filters", () => {
    expect(keys({})).toEqual(["a", "b", "c"]);
  });
  it("searches ignoring case and accents", () => {
    expect(keys({ search: "joao" })).toEqual(["a", "b"]);
    expect(keys({ search: "  TRANSFER " })).toEqual(["c"]);
  });
  it("combines state and plan", () => {
    expect(keys({ status: "Pendente" })).toEqual(["b"]);
    expect(keys({ plan: "Hospedagem", status: "Vencida" })).toEqual([]);
    expect(keys({ plan: "Transfer", search: "ana" })).toEqual(["c"]);
  });
});
