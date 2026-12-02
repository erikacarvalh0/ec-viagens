"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button, Dialog, Notice, type ButtonProps } from "@/design-system";

import { setTripArchived } from "./archiving";

type ArchiveTripButtonProps = {
  tripId: string;
  tripName: string;
  archived: boolean;
  variant?: ButtonProps["variant"];
};

/**
 * "Arquivar viagem" asks first (layout 31); "Restaurar viagem" restores
 * right away, since nothing is lost either way.
 */
export function ArchiveTripButton({ tripId, tripName, archived, variant = "secondary" }: ArchiveTripButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  const run = () => {
    setError("");
    startTransition(async () => {
      const result = await setTripArchived(tripId, !archived);
      if (result.error) {
        setError(result.error);
        return;
      }
      setConfirming(false);
      router.refresh();
    });
  };

  return (
    <>
      <Button variant={variant} loading={pending && !confirming} onClick={archived ? run : () => setConfirming(true)}>
        {archived ? "Restaurar viagem" : "Arquivar viagem"}
      </Button>
      {error && !confirming && <Notice tone="error" role="alert">{error}</Notice>}
      {!archived && (
        <Dialog
          open={confirming}
          onClose={() => { if (!pending) setConfirming(false); }}
          title={`Arquivar ${tripName}?`}
          description="A viagem sairá da lista de ativas. Os dados serão preservados no histórico."
        >
          {error && <Notice tone="error" role="alert">{error}</Notice>}
          <div className="ec-dialog__actions">
            <Button variant="secondary" disabled={pending} onClick={() => setConfirming(false)}>Cancelar</Button>
            <Button loading={pending} onClick={run}>Arquivar viagem</Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
