"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";

import { FieldError, errorProps } from "@/components/FieldError";
import { SubmitButton } from "@/components/SubmitButton";
import { useBlurValidation } from "@/components/useBlurValidation";
import { FormFeedback } from "@/components/FormFeedback";
import { Badge, Button, Input, Select, Notice, Table, type BadgeTone } from "@/design-system";

import { AcceptancesDialog, type Acceptance } from "./AcceptancesDialog";
import { generateInvitation } from "./actions";
import { invitationFieldErrors } from "./invitation-options";
import { InvitationShareLink } from "./InvitationShareLink";
import { revokeInvitation } from "./invitation-management";
import { renewExpiredInvitation } from "./invitation-renewal-action";

export type BoardInvitation = {
  id: string;
  shared: boolean;
  maxUses: number | null;
  useCount: number;
  status: "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";
  expiresAt: string;
  createdAt: string;
  /** Unknown for invitations accepted before this was kept. */
  acceptedByName: string | null;
  /** Shared links: who joined through it (kept since the list exists). */
  acceptances: Acceptance[];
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
export function InvitationBoard({ tripId, archived, invitations, defaultExpiry }: {
  tripId: string;
  defaultExpiry: string;
  archived: boolean;
  invitations: BoardInvitation[];
}) {
  const router = useRouter();
  const [state, formAction] = useActionState(generateInvitation.bind(null, tripId), { error: "" });
  const [renewedUrl, setRenewedUrl] = useState<string | null>(null);
  const [type, setType] = useState("individual");
  const [limited, setLimited] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const validation = useBlurValidation((form) => invitationFieldErrors(new FormData(form)));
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
          <p className="invitation-board__muted">{type === "individual" ? "O link é individual e de uso único: vale para uma pessoa entrar na viagem." : "Compartilhe o mesmo link com várias pessoas."}</p>
          {archived ? (
            <Notice tone="warning">Esta viagem está arquivada e não recebe novas participantes. Restaure a viagem para convidar alguém.</Notice>
          ) : (
            <>
              <form
                className="trip-form account-form"
                action={formAction}
                {...validation.formProps}
                onSubmit={(event) => { if (!validation.validateAll(event.currentTarget)) event.preventDefault(); }}
              >
                <div className="form-field">
                  <label htmlFor="invite-type">Tipo de convite</label>
                  <Select id="invite-type" name="type" value={type} onChange={(event) => setType(event.target.value)}>
                    <option value="individual">Convite individual</option>
                    <option value="shared">Convite compartilhável</option>
                  </Select>
                </div>
                {type === "shared" && (
                  <div className="form-field">
                    <label htmlFor="invite-limit">Limite de utilizações</label>
                    <Select id="invite-limit" value={limited ? "limited" : "unlimited"} onChange={(event) => setLimited(event.target.value === "limited")}>
                      <option value="unlimited">Ilimitado</option>
                      <option value="limited">Definir limite</option>
                    </Select>
                  </div>
                )}
                {type === "shared" && limited && (
                  <div className="form-field">
                    <label htmlFor="invite-max-uses">Quantidade de utilizações</label>
                    <Input id="invite-max-uses" name="maxUses" type="number" min={1} required
                      {...errorProps("invite-max-uses-error", validation.errors.maxUses)} />
                    <FieldError id="invite-max-uses-error" message={validation.errors.maxUses} />
                  </div>
                )}
                <div className="form-field">
                  <label htmlFor="invite-expiry">Data de expiração</label>
                  <Input id="invite-expiry" name="expiresAt" type="date" defaultValue={defaultExpiry} required
                    {...errorProps("invite-expiry-error", validation.errors.expiresAt)} />
                  <FieldError id="invite-expiry-error" message={validation.errors.expiresAt} />
                </div>
                <SubmitButton pendingLabel="Gerando..." className="invitation-board__generate">{type === "individual" ? "Gerar convite individual" : "Gerar convite compartilhável"}</SubmitButton>
              </form>
              <FormFeedback trigger={state} error={state.error} />
            </>
          )}
        </section>
        <section className="ec-panel invitation-board__card" aria-labelledby="share-heading" aria-live="polite">
          <h2 id="share-heading">Pronto para compartilhar</h2>
          {freshUrl ? (
            <>
              <p><Badge tone="warning">Convite pendente</Badge></p>
              <p className="invitation-board__muted">Link gerado · compartilhe antes da expiração</p>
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
        <FormFeedback error={error} />
        {invitations.length === 0 ? (
          <p className="invitation-board__muted">Nenhum convite gerado ainda.</p>
        ) : (
          <Table
            caption="Convites gerados"
            columns={[{ label: "Criado em" }, { label: "Tipo" }, { label: "Válido até" }, { label: "Estado" }, { label: "Aceito por" }, { label: "Utilizações" }, { label: "Link" }, { label: "Ação", align: "end" }]}
            rows={invitations.map((invitation) => {
              const expired = invitation.status === "PENDING" && new Date(invitation.expiresAt).getTime() <= now;
              const [label, tone] = expired ? STATUS.EXPIRED : STATUS[invitation.status];
              const open = invitation.status === "PENDING" && !expired;
              const busy = busyId === invitation.id;
              return {
                key: invitation.id,
                cells: [
                  day(invitation.createdAt),
                  invitation.shared ? "Compartilhável" : "Individual",
                  open || expired ? day(invitation.expiresAt) : "—",
                  <Badge key="status" tone={tone}>{invitation.shared && open ? "Ativo" : invitation.shared && invitation.status === "ACCEPTED" ? "Limite atingido" : label}</Badge>,
                  invitation.shared
                    ? <AcceptancesDialog key="accepted" acceptances={invitation.acceptances} useCount={invitation.useCount} />
                    : invitation.acceptedByName ?? "—",
                  invitation.shared ? `${invitation.useCount}/${invitation.maxUses ?? "∞"}` : invitation.status === "ACCEPTED" ? "1/1" : "0/1",
                  open && invitation.url ? <Button key="copy" size="sm" variant="ghost" onClick={async () => {
                    try { await navigator.clipboard.writeText(invitation.url!); setCopied(invitation.id); window.setTimeout(() => setCopied((current) => current === invitation.id ? null : current), 2000); }
                    catch { setError("Não foi possível copiar o link."); }
                  }}>{copied === invitation.id ? "Link copiado!" : "Copiar link"}</Button> : "—",
                  <span key="actions" className="invitation-board__actions">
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

    </>
  );
}
