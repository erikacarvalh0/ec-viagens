"use client";

import { useState, type ReactNode } from "react";

import { Input, Select, Table, type TableColumn } from "@/design-system";

export type FilterableRow = {
  key: string;
  cells: ReactNode[];
  /** What the filters look at: searchable text, the row's state and plan. */
  filter: { text: string; status: string; plan: string };
};

/** Lowercase without accents, so "joao" finds "João". */
const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Rows whose text has the search and whose state and plan match, when chosen. */
export function filterRows(rows: FilterableRow[], filters: { search: string; status: string; plan: string }) {
  const search = fold(filters.search.trim());
  return rows.filter((row) =>
    (!search || fold(row.filter.text).includes(search))
    && (!filters.status || row.filter.status === filters.status)
    && (!filters.plan || row.filter.plan === filters.plan));
}

/**
 * The trip's charges with a search, a state and a plan filter. The search
 * applies when the field is left (or on Enter); the lists apply on choice.
 */
export function ChargesTable({ caption, columns, rows }: { caption: string; columns: TableColumn[]; rows: FilterableRow[] }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [plan, setPlan] = useState("");
  const statuses = [...new Set(rows.map((row) => row.filter.status))].sort();
  const plans = [...new Set(rows.map((row) => row.filter.plan))].sort();
  const visible = filterRows(rows, { search, status, plan });

  return (
    <>
      <div className="charges-filters" role="search" aria-label="Filtrar cobranças">
        <div className="form-field">
          <label htmlFor="charges-search">Buscar</label>
          <Input
            id="charges-search"
            type="search"
            placeholder="Participante ou plano"
            onBlur={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") setSearch(event.currentTarget.value);
            }}
          />
        </div>
        <div className="form-field">
          <label htmlFor="charges-status">Estado</label>
          <Select id="charges-status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Todos</option>
            {statuses.map((option) => <option key={option} value={option}>{option}</option>)}
          </Select>
        </div>
        <div className="form-field">
          <label htmlFor="charges-plan">Plano</label>
          <Select id="charges-plan" value={plan} onChange={(event) => setPlan(event.target.value)}>
            <option value="">Todos</option>
            {plans.map((option) => <option key={option} value={option}>{option}</option>)}
          </Select>
        </div>
      </div>
      <p className="ec-visually-hidden" role="status">
        {visible.length === rows.length ? "" : `${visible.length} de ${rows.length} cobranças`}
      </p>
      {visible.length
        ? <Table caption={caption} columns={columns} rows={visible.map(({ key, cells }) => ({ key, cells }))} />
        : <p className="payments-page__empty">Nenhuma cobrança com esses filtros.</p>}
    </>
  );
}
