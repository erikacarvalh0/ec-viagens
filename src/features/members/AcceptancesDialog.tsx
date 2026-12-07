"use client";

import { useState } from "react";

import { Button, Dialog, Table } from "@/design-system";

export type Acceptance = { name: string; email: string; acceptedAt: string };

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

/**
 * "Aceito por" of a shared link: a link to the list of everyone who joined
 * through it, with name, e-mail and when. Entries from before this list was
 * kept are counted in the uses but cannot be named.
 */
export function AcceptancesDialog({ acceptances, useCount }: { acceptances: Acceptance[]; useCount: number }) {
  const [open, setOpen] = useState(false);
  if (useCount === 0) return <>—</>;
  const unnamed = useCount - acceptances.length;
  const label = useCount === 1 ? "1 pessoa" : `${useCount} pessoas`;

  return (
    <>
      <button type="button" className="ec-link" onClick={() => setOpen(true)} aria-label={`Ver quem aceitou: ${label}`}>
        {label}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Aceito por" description="Pessoas que entraram na viagem por este link.">
        {acceptances.length > 0 && (
          <Table
            caption="Quem aceitou o convite"
            columns={[{ label: "Nome" }, { label: "E-mail" }, { label: "Aceito em" }]}
            rows={acceptances.map((acceptance) => ({
              key: acceptance.email + acceptance.acceptedAt,
              cells: [acceptance.name, acceptance.email, dateTime(acceptance.acceptedAt)],
            }))}
          />
        )}
        {unnamed > 0 && (
          <p className="invitation-board__muted">
            {unnamed === 1 ? "1 entrada anterior" : `${unnamed} entradas anteriores`} a esta lista não {unnamed === 1 ? "aparece" : "aparecem"} aqui.
          </p>
        )}
        <div className="ec-dialog__actions">
          <Button variant="secondary" onClick={() => setOpen(false)}>Fechar</Button>
        </div>
      </Dialog>
    </>
  );
}
