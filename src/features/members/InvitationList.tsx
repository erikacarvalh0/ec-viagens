"use client";

import { useState, useTransition } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { Badge, Button, Card, type BadgeTone } from "@/design-system";

import { InvitationShareLink } from "./InvitationShareLink";
import { revokeInvitation } from "./invitation-management";
import { renewExpiredInvitation } from "./invitation-renewal-action";

const INVITATION_STATUS: Record<Invitation["status"], [string, BadgeTone]> = {
  PENDING: ["Pendente", "warning"],
  ACCEPTED: ["Aceito", "success"],
  EXPIRED: ["Expirado", "error"],
  REVOKED: ["Revogado", "neutral"],
};

type Invitation = {
  id: string;
  status: "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";
  expiresAt: string;
  createdAt: string;
  /** Unknown for invitations accepted before this was kept. */
  acceptedByName: string | null;
  /** The link of a valid pending invitation, to copy again. */
  url: string | null;
};

export function InvitationList({ tripId, invitations }: { tripId: string; invitations: Invitation[] }) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [renewedUrl, setRenewedUrl] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const now = Date.now();
  return (
    <Card padding="lg">
      <h2>Convites gerados</h2>
      <p>Cada link é individual. Enquanto o convite estiver pendente, você pode copiar o link de novo.</p>
      {renewedUrl && (
        <InvitationShareLink url={renewedUrl}>
          <p>Seu novo link foi gerado. Ele também fica na lista enquanto estiver pendente.</p>
        </InvitationShareLink>
      )}
      {invitations.length === 0 ? <p>Nenhum convite gerado ainda.</p> : (
        <ul>
          {invitations.map((invitation) => {
            const expired = invitation.status === "PENDING" && new Date(invitation.expiresAt).getTime() <= now;
            const [status, tone] = expired ? INVITATION_STATUS.EXPIRED : INVITATION_STATUS[invitation.status];
            return (
              <li key={invitation.id}>
                <span>
                  <Badge tone={tone}>{status}</Badge>{" "}
                  {invitation.status === "ACCEPTED" && invitation.acceptedByName && `por ${invitation.acceptedByName} · `}
                  Criado em {new Date(invitation.createdAt).toLocaleDateString("pt-BR")}
                </span>
                {invitation.url && !expired && (
                  <details className="invitation-copy">
                    <summary>Mostrar link</summary>
                    <InvitationShareLink url={invitation.url} />
                  </details>
                )}
                {expired && (
                  <Button type="button" variant="secondary" disabled={pending}
                    onClick={() => {
                      setError("");
                      setPendingId(invitation.id);
                      startTransition(async () => {
                        try {
                          const result = await renewExpiredInvitation(tripId, invitation.id);
                          if (result.error) setError(result.error);
                          else if (result.invitationUrl) setRenewedUrl(result.invitationUrl);
                        } catch {
                          setError("Não foi possível renovar o convite.");
                        } finally {
                          setPendingId(null);
                        }
                      });
                    }}>
                    {pendingId === invitation.id ? "Renovando..." : "Gerar novo link"}
                  </Button>
                )}
                {invitation.status === "PENDING" && !expired && (
                  <Button type="button" variant="secondary" disabled={pending}
                    onClick={() => {
                      setError("");
                      setPendingId(invitation.id);
                      startTransition(async () => {
                        const result = await revokeInvitation(tripId, invitation.id);
                        setPendingId(null);
                        if (result.error) {
                          setError(result.error);
                          return;
                        }
                        window.location.reload();
                      });
                    }}>
                    {pendingId === invitation.id ? "Revogando..." : "Revogar convite"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <FormFeedback error={error} />
    </Card>
  );
}
