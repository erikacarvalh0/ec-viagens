"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";

import { SubmitButton } from "@/components/SubmitButton";
import { Badge, Button, Dialog, Notice, Table, type BadgeTone } from "@/design-system";

import { generateInvitation } from "./actions";
import { InvitationShareLink } from "./InvitationShareLink";
import { revokeInvitation } from "./invitation-management";
import { renewExpiredInvitation } from "./invitation-renewal-action";

export type BoardInvitation = {
  id: string;
  status: "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";
  expiresAt: string;
  createdAt: string;
  /** Unknown for invitations accepted before this was kept. */
  acceptedByName: string | null;
  /** The link of a valid pending invitation, to copy again. */
  url: string | null;
};

const STATUS: Record<BoardInvitation["status"], [string, BadgeTone]> = {
  PENDING: ["Pendente", "warning"],
  ACCEPTED: ["Aceito", "success"],
  EXPIRED: ["Expirado", "error"],
  REVOKED: ["Revogado", "neutral"],
};

const day = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

/**
 * Layout 14: generating an individual link, the link ready to share, and
 * every invitation with what can still be done with it.
 */
export function InvitationBoard({ tripId, archived, invitations }: {
  tripId: string;
  archived: boolean;
  invitations: BoardInvitation[];
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(generateInvitation.bind(null, tripId), { error: "" });
  const [renewedUrl, setRenewedUrl] = useState<string | null>(null);
  const [shown, setShown] = useState<BoardInvitation | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const now = Date.now();
  const freshUrl = renewedUrl ?? state.invitationUrl ?? null;

  const act = (id: string, run: () => Promise<{ error?: string; invitationUrl?: string }>) => {
    setError("");
    setBusyId(id);
    startTransition(async () => {
      try {
        const result = await run();
        if (result.error) setError(result.error);
        else if (result.invitationUrl) setRenewedUrl(result.invitationUrl);
        router.refresh();
      } catch {
        setError("Não foi possível concluir. Tente novamente.");
      } finally {
        setBusyId(null);
      }
    });
  };

  return (
    <>
      <div className="invitation-board">
        <section className="ec-panel invitation-board__card" aria-labelledby="invite-heading">
          <h2 id="invite-heading">Convidar para a viagem</h2>
          <p className="invitation-board__muted">O link é individual e de uso único: vale para uma pessoa entrar na viagem.</p>
          {archived ? (
            <Notice tone="warning">Esta viagem está arquivada e não recebe novas participantes. Restaure a viagem para convidar alguém.</Notice>
          ) : (
            <>
              <p className="invitation-board__muted">Validade de 7 dias. Compartilhe o link gerado apenas com a pessoa convidada.</p>
              <form action={formAction}>
                <SubmitButton pendingLabel="Gerando..." className="invitation-board__generate">Gerar convite individual</SubmitButton>
              </form>
              {state.error && <Notice tone="error" role="alert">{state.error}</Notice>}
            </>
          )}
        </section>
        <section className="ec-panel invitation-board__card" aria-labelledby="share-heading" aria-live="polite">
          <h2 id="share-heading">Pronto para compartilhar</h2>
          {freshUrl ? (
            <>
              <p><Badge tone="warning">Convite pendente</Badge></p>
              <p className="invitation-board__muted">Link individual gerado · válido por 7 dias</p>
              <InvitationShareLink url={freshUrl} />
              <p className="invitation-board__muted">Enquanto o convite estiver pendente, o link também fica na lista abaixo.</p>
            </>
          ) : (
            <p className="invitation-board__muted">Gere um convite para ver o link aqui, pronto para copiar ou enviar pelo WhatsApp.</p>
          )}
        </section>
      </div>

      <section className="invitation-board__list" aria-labelledby="invitations-heading">
        <h2 id="invitations-heading" className="invitation-board__title">Convites gerados</h2>
        {error && <Notice tone="error" role="alert">{error}</Notice>}
        {invitations.length === 0 ? (
          <p className="invitation-board__muted">Nenhum convite gerado ainda.</p>
        ) : (
          <Table
            caption="Convites gerados"
            columns={[{ label: "Criado em" }, { label: "Válido até" }, { label: "Estado" }, { label: "Aceito por" }, { label: "Ação", align: "end" }]}
            rows={invitations.map((invitation) => {
              const expired = invitation.status === "PENDING" && new Date(invitation.expiresAt).getTime() <= now;
              const [label, tone] = expired ? STATUS.EXPIRED : STATUS[invitation.status];
              const open = invitation.status === "PENDING" && !expired;
              const busy = busyId === invitation.id;
              return {
                key: invitation.id,
                cells: [
                  day(invitation.createdAt),
                  open || expired ? day(invitation.expiresAt) : "—",
                  <Badge key="status" tone={tone}>{label}</Badge>,
                  invitation.acceptedByName ?? "—",
                  <span key="actions" className="invitation-board__actions">
                    {open && invitation.url && (
                      <Button size="sm" variant="ghost" onClick={() => setShown(invitation)}>Mostrar link</Button>
                    )}
                    {open && (
                      <Button size="sm" variant="ghost" disabled={pending}
                        onClick={() => act(invitation.id, () => revokeInvitation(tripId, invitation.id))}>
                        {busy ? "Revogando..." : "Revogar convite"}
                      </Button>
                    )}
                    {expired && (
                      <Button size="sm" variant="ghost" disabled={pending}
                        onClick={() => act(invitation.id, () => renewExpiredInvitation(tripId, invitation.id))}>
                        {busy ? "Renovando..." : "Gerar novo link"}
                      </Button>
                    )}
                    {!open && !expired && <span className="invitation-board__muted">Indisponível</span>}
                  </span>,
                ],
              };
            })}
          />
        )}
      </section>

      <Dialog
        open={shown !== null}
        onClose={() => setShown(null)}
        title="Link do convite"
        description={shown ? `Pendente · válido até ${day(shown.expiresAt)}. Compartilhe apenas com a pessoa convidada.` : undefined}
      >
        {shown?.url && <InvitationShareLink url={shown.url} />}
        <div className="ec-dialog__actions">
          <Button variant="secondary" onClick={() => setShown(null)}>Fechar</Button>
        </div>
      </Dialog>
    </>
  );
}
