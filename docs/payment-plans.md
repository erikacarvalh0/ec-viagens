# Payment plans and charges

A plan's amount is what **each participant** pays: issuing a plan's charges
creates one charge of that amount, with its own Asaas payment link, for every
participant selected. A plan can be charged to the same person again (e.g. a
monthly plan); the form flags who already has a charge in it.

## Installments

Asaas refuses a payment link whose installments would be under R$ 5,00
("R$ 10,00 só pode ser parcelado em até 2 vezes"). Plan creation checks it
(`installmentLimit` in `src/features/payments/schema.ts`), the form disables
the options an amount does not allow, and links for plans saved before the
check offer only what Asaas accepts (`planInstallments`).

With a credit card, Asaas confirms every installment at the purchase (the card
issuer bills them monthly), so the charge shows as paid with all installments
paid; the page says why. With boleto, each installment is paid on its own and
"Pagar a próxima parcela" opens the next one. `ChargeInstallment.billingType`
keeps the method Asaas reports.

## Failed links

A charge is saved before its link is created, so the link can carry the
charge's ID. When Asaas fails, the charge stays on the page without a link.
Issuing again for the same participant and plan reuses that charge instead of
creating a second one, and "Gerar link de pagamento" does the same for one
charge. Whichever links it first keeps its link; the other's is closed.

## Who sees what

Admins see every plan and charge. A participant sees only the plans with a
charge for her, and only her own charges in them.

## Pages

`/trips/<slug>/payments` follows layouts 20 (admins) and 21 (participants).

- Admins: "Novo plano" and, once there is a plan, "Emitir cobranças" in the
  heading, each opening its form in a dialog (the dialog stays open after a
  partial failure, so the same choices can be sent again). Below: links to
  the report and the reminders, a table of plans (value per participant, due
  day, installments, charges, "Excluir plano" while nothing was paid, which
  asks in a dialog) and the trip's charges, with a search (applied when the
  field is left), a state and a plan filter.
- Participants: metrics (open amount, paid amount, next due date) and a table
  of their own charges only.
- A charge bought in installments shows one row per installment
  ("Hospedagem · 2ª parcela"). Its actions sit on the next installment to pay.
- Each charge's "Detalhes" opens a dialog: a summary (state, value, due
  date, participant), the payment link, the Asaas invoice of each installment
  ("Faturas no Asaas"), "Gerar link de pagamento" / "Atualizar pelo Asaas" and "Cancelar
  cobrança" for admins, scheduling a reminder for admins, and the monthly
  reminder day for the person charged. A row notes "Lembretes parados" or
  "Lembrete cancelado" for admins.

The report (`/payments/report`, layout 22) shows the expected, received and
pending totals, how to read them, and a balance table per participant with a
total row; "Exportar CSV" downloads the same balances.
