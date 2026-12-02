"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button, Dialog, Input, LinkButton, Notice } from "@/design-system";

import { setTripArchived } from "./archiving";
import { deleteEmptyTrip } from "./deletion";

type DeleteTripButtonProps = {
  tripId: string;
  tripName: string;
  slug: string;
  archived: boolean;
  /** What keeps the trip from being deleted, counted on the page with the same rules the action checks again. */
  blockers: { charges: boolean; photos: boolean };
};

/**
 * "Excluir viagem": a trip with charges or photos explains why it can't be
 * deleted and offers the way out (layout 32); an empty trip asks to type
 * EXCLUIR before deleting it for good.
 */
export function DeleteTripButton({ tripId, tripName, slug, archived, blockers }: DeleteTripButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const blocked = blockers.charges || blockers.photos;

  const close = () => {
    if (pending) return;
    setOpen(false);
    setConfirmation("");
    setError("");
  };

  const archiveInstead = () => startTransition(async () => {
    const result = await setTripArchived(tripId, true);
    if (result.error) {
      setError(result.error);
      return;
    }
    router.push(`/trips/${encodeURIComponent(slug)}/overview`);
    router.refresh();
  });

  const remove = () => startTransition(async () => {
    setError("");
    const result = await deleteEmptyTrip(tripId, confirmation);
    if (result.error) {
      setError(result.error);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  });

  return (
    <>
      <Button variant="ghost" className="delete-trip__open" onClick={() => setOpen(true)}>Excluir viagem</Button>
      {blocked ? (
        <Dialog
          open={open}
          onClose={close}
          title="Exclusão indisponível"
          description={blockers.charges
            ? "Há cobranças vinculadas à viagem. Para preservar os registros, prefira arquivar."
            : "Há fotos na galeria da viagem. Remova as fotos antes de excluir a viagem."}
        >
          {blockers.charges && blockers.photos && (
            <p className="ec-dialog__description">Há também fotos na galeria, que precisariam ser removidas antes.</p>
          )}
          {error && <Notice tone="error" role="alert">{error}</Notice>}
          <div className="ec-dialog__actions">
            <Button variant="secondary" disabled={pending} onClick={close}>Cancelar</Button>
            {blockers.charges && !archived && <Button loading={pending} onClick={archiveInstead}>Arquivar em vez disso</Button>}
            {!blockers.charges && <LinkButton href={`/trips/${encodeURIComponent(slug)}/photos`}>Ver galeria</LinkButton>}
            <Button variant="secondary" disabled>Excluir indisponível</Button>
          </div>
        </Dialog>
      ) : (
        <Dialog
          open={open}
          onClose={close}
          title={`Excluir ${tripName}?`}
          description="Esta ação é permanente. Participantes, convites e preferências de transporte da viagem também são removidos."
        >
          <form className="delete-trip" onSubmit={(event) => {
            event.preventDefault();
            if (confirmation === "EXCLUIR") remove();
          }}>
            <label htmlFor="delete-trip-confirmation">Digite EXCLUIR para confirmar</label>
            <Input
              id="delete-trip-confirmation"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off"
              disabled={pending}
            />
            {error && <Notice tone="error" role="alert">{error}</Notice>}
            <div className="ec-dialog__actions">
              <Button variant="secondary" disabled={pending} onClick={close}>Cancelar</Button>
              <Button type="submit" variant="danger" loading={pending} disabled={confirmation !== "EXCLUIR"}>
                Excluir viagem permanentemente
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
