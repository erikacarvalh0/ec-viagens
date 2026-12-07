"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { Button, Dialog, Input, Notice, Select } from "@/design-system";
import { assignResponsibility, removeResponsibility } from "@/features/responsibilities/actions";
import { responsibilityAreas, type ResponsibilityInput } from "@/features/responsibilities/schema";

import { updateMemberRole } from "./actions";

type Title = ResponsibilityInput["title"];

export type AccessMember = {
  id: string;
  name: string;
  role: "ADMIN" | "MEMBER";
  titles: Array<{ title: Title; description: string }>;
};

/**
 * "Gerenciar acesso" (layout 15): the member's role in the trip and their
 * function. Saving runs the same actions as before, only for what changed.
 */
export function AccessDialog({ tripId, tripName, member, lastAdmin }: {
  tripId: string;
  tripName: string;
  member: AccessMember;
  /** The trip's only admin cannot stop being one. */
  lastAdmin: boolean;
}) {
  const router = useRouter();
  const ids = useId();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const initialTitle = member.titles[0]?.title ?? "";
  const initialDescription = member.titles[0]?.description ?? "";
  const [role, setRole] = useState(member.role);
  const [title, setTitle] = useState<Title | "">(initialTitle);
  const [description, setDescription] = useState(initialDescription);

  const reset = () => {
    setRole(member.role);
    setTitle(initialTitle);
    setDescription(initialDescription);
    setError("");
  };
  const close = () => {
    if (pending) return;
    setOpen(false);
    reset();
  };

  const save = () => startTransition(async () => {
    setError("");
    const fail = (message: string) => { setError(message); return true; };
    if (role !== member.role) {
      const result = await updateMemberRole(tripId, member.id, role, { error: "" });
      if (result.error && fail(result.error)) return;
    }
    // Functions change only when the field did, so saving a role keeps a second function.
    if (title !== initialTitle || description !== initialDescription) {
      for (const entry of member.titles) {
        if (entry.title === title) continue;
        const result = await removeResponsibility(tripId, member.id, { error: "" }, entry.title);
        if (result.error && fail(result.error)) return;
      }
      if (title) {
        const result = await assignResponsibility(tripId, member.id, { error: "" }, { title, description });
        if (result.error && fail(result.error)) return;
      }
    }
    setOpen(false);
    router.refresh();
  });

  return (
    <>
      <button type="button" className="ec-link member-access__open" onClick={() => setOpen(true)} aria-label={`Gerenciar acesso: ${member.name}`}>
        Gerenciar acesso
      </button>
      <Dialog open={open} onClose={close} title="Acesso e responsabilidade" description={`${member.name} · ${tripName}`}>
        <form className="member-access" onSubmit={(event) => { event.preventDefault(); save(); }}>
          <div className="member-access__field">
            <label htmlFor={`${ids}-role`}>Papel na viagem</label>
            <Select id={`${ids}-role`} value={role} disabled={pending || lastAdmin} aria-describedby={lastAdmin ? `${ids}-last-admin` : undefined}
              onChange={(event) => setRole(event.target.value as AccessMember["role"])}>
              <option value="MEMBER">Participante</option>
              <option value="ADMIN">Administradora</option>
            </Select>
            {lastAdmin && (
              <small id={`${ids}-last-admin`}>Única administradora: a viagem precisa de pelo menos uma. Torne outra pessoa admin antes.</small>
            )}
          </div>
          <div className="member-access__field">
            <label htmlFor={`${ids}-title`}>Responsabilidade</label>
            <Select id={`${ids}-title`} value={title} disabled={pending} aria-describedby={`${ids}-title-hint`}
              onChange={(event) => setTitle(event.target.value as Title | "")}>
              <option value="">Sem função atribuída</option>
              <option value="VAN_COORDINATOR">{responsibilityAreas.VAN_COORDINATOR}</option>
              <option value="ORGANIZER">{responsibilityAreas.ORGANIZER}</option>
            </Select>
            <small id={`${ids}-title-hint`}>A função não concede permissões administrativas.</small>
          </div>
          {title && (
            <div className="member-access__field">
              <label htmlFor={`${ids}-description`}>Descrição da função</label>
              <Input id={`${ids}-description`} value={description} maxLength={500} disabled={pending}
                placeholder="Ex.: organizar os horários de ida e retorno" onChange={(event) => setDescription(event.target.value)} />
            </div>
          )}
          {member.titles.length > 1 && (
            <Notice tone="warning">
              {member.name} tem duas funções: {member.titles.map((entry) => responsibilityAreas[entry.title]).join(" e ")}. Mudar a responsabilidade aqui mantém só a escolhida.
            </Notice>
          )}
          <FormFeedback error={error} />
          <div className="ec-dialog__actions">
            <Button variant="secondary" disabled={pending} onClick={close}>Cancelar</Button>
            <Button type="submit" loading={pending}>Salvar acesso</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
