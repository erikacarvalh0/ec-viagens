"use client";

import { Plus } from "lucide-react";
import { useState, type ComponentProps } from "react";

import { Button, Dialog } from "@/design-system";

import { ChargeForm } from "./ChargeForm";
import { PaymentPlanForm } from "./PaymentPlanForm";

/**
 * The payments page's heading actions: a new plan, and issuing charges once
 * there is a plan to charge. Each form opens in its own dialog.
 */
export function PaymentsActions({ tripId, plans, members }: Omit<ComponentProps<typeof ChargeForm>, "tripId"> & { tripId: string }) {
  const [open, setOpen] = useState<"plan" | "charge" | null>(null);
  const close = () => setOpen(null);

  return (
    <div className="payments-actions">
      {plans.length > 0 && (
        <Button variant="secondary" onClick={() => setOpen("charge")}>Emitir cobranças</Button>
      )}
      <Button onClick={() => setOpen("plan")}>
        <Plus aria-hidden="true" size={18} />
        Novo plano
      </Button>
      <Dialog open={open === "plan"} onClose={close} title="Novo plano de pagamento">
        <PaymentPlanForm tripId={tripId} />
        <div className="ec-dialog__actions">
          <Button variant="ghost" onClick={close}>Fechar</Button>
        </div>
      </Dialog>
      <Dialog open={open === "charge"} onClose={close} title="Emitir cobranças">
        <ChargeForm tripId={tripId} plans={plans} members={members} />
        <div className="ec-dialog__actions">
          <Button variant="ghost" onClick={close}>Fechar</Button>
        </div>
      </Dialog>
    </div>
  );
}
