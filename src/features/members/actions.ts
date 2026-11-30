"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { EmailNotVerifiedError } from "@/features/auth/verified-email";
import type { ActionState } from "@/lib/action-state";
import { logUnexpectedError } from "@/lib/errors";

import {
  acceptInvitation,
  createInvitation,
} from "./invitations";
import { changeMemberRole } from "./permissions";

export type MemberActionState = ActionState & { invitationUrl?: string };

export async function generateInvitation(
  tripId: string,
  _previous: MemberActionState,
): Promise<MemberActionState> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL;

  if (!baseUrl) {
    return { error: "Configure NEXT_PUBLIC_APP_URL para compartilhar convites." };
  }

  try {
    const token = await createInvitation(tripId);
    const invitationUrl = new URL(`/invite/${token}`, baseUrl).toString();
    revalidatePath(`/trips/${tripId}/members`);

    return { error: "", invitationUrl };
  } catch (error) {
    logUnexpectedError("members.generateInvitation", error);
    return { error: "Apenas administradoras podem criar convites nesta viagem." };
  }
}

export async function updateMemberRole(
  tripId: string,
  memberId: string,
  role: "ADMIN" | "MEMBER",
  _previous: MemberActionState,
): Promise<MemberActionState> {
  try {
    await changeMemberRole(tripId, memberId, role);
    revalidatePath(`/trips/${tripId}/members`);

    return { error: "" };
  } catch (error) {
    logUnexpectedError("members.updateMemberRole", error);
    return {
      error: "Não foi possível alterar o papel. A última administradora não pode deixar de ser admin.",
    };
  }
}

export async function redeemInvitation(
  token: string,
  _previous: MemberActionState,
): Promise<MemberActionState> {
  let tripId: string;

  try {
    tripId = await acceptInvitation(token);
  } catch (error) {
    logUnexpectedError("members.redeemInvitation", error);
    if (error instanceof EmailNotVerifiedError) {
      return { error: "Seu e-mail não foi confirmado. Entre novamente com o Google para aceitar o convite." };
    }
    return { error: "Este convite expirou, já foi usado ou é inválido." };
  }

  revalidatePath(`/trips/${tripId}/members`);
  redirect(`/trips/${tripId}/members`);
}
