"use client";

import { useState, useTransition } from "react";

import { FormFeedback } from "@/components/FormFeedback";
import { Button, Input } from "@/design-system";

import { LocationFields } from "./LocationFields";
import { updateProfile } from "./profile";
import { type ProfileDraft, profileSchema } from "./schema";

export function ProfileForm({ initial, email }: {
  initial: ProfileDraft;
  /** The Google account's e-mail, shown and not editable. */
  email: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  return (
    <form className="trip-form account-form" onChange={() => setSaved(false)} onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const field = (name: keyof ProfileDraft) => String(form.get(name) ?? "");
      const parsed = profileSchema.safeParse({
        name: field("name"),
        state: field("state"),
        city: field("city"),
        whatsapp: field("whatsapp"),
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Verifique os dados.");
        return;
      }
      setError("");
      startTransition(async () => {
        const result = await updateProfile(parsed.data);
        if (!result.success) setError(result.error);
        else setSaved(true);
      });
    }}>
      <div className="form-field">
        <label htmlFor="profile-name">Nome *</label>
        <Input id="profile-name" name="name" defaultValue={initial.name} maxLength={100} required disabled={pending} />
      </div>
      <div className="form-field">
        <label htmlFor="profile-email">E-mail da conta Google</label>
        <Input id="profile-email" value={email} readOnly disabled aria-describedby="profile-email-hint" />
        <small id="profile-email-hint" className="muted">Você entra com a conta Google deste e-mail.</small>
      </div>
      <div className="account-form__place">
        <LocationFields initial={initial} disabled={pending} />
      </div>
      <FormFeedback error={error} success={saved && "Perfil atualizado com sucesso."} />
      <Button className="account-form__submit" type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar perfil"}</Button>
    </form>
  );
}
