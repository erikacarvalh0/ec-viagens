"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { EmailNotVerifiedError } from "@/features/auth/verified-email";
import type { ActionState } from "@/lib/action-state";
import { ExpectedError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { ArchivedTripError } from "./errors";
import { parseInvitationOptions } from "./invitation-options";
import { acceptInvitation, createInvitation } from "./invitations";
import { changeMemberRole } from "./permissions";

export type MemberActionState = ActionState & { invitationUrl?: string };

export async function generateInvitation(
  tripId: string,
  _previous: MemberActionState,
  data: FormData = new FormData(),
): Promise<MemberActionState> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL;

  if (!baseUrl) {
    return { error: "Configure NEXT_PUBLIC_APP_URL para compartilhar convites." };
  }

  let options;
  try { options = parseInvitationOptions(data); } catch { return { error: "Informe uma data de expiração e um limite de utilizações válidos." }; }
  try {
    const token = await createInvitation(tripId, options);
    const invitationUrl = new URL(`/invite/${token}`, baseUrl).toString();
    revalidatePath("/trips/[tripSlug]/members", "page");

    revalidatePath("/trips/[tripSlug]/members/invitations", "page");
    return { error: "", invitationUrl };
  } catch (error) {
    logUnexpectedError("members.generateInvitation", error);
    if (error instanceof ArchivedTripError) {
      return { error: "Esta viagem está arquivada. Restaure a viagem para criar convites." };
    }
    return {
      error: error instanceof ExpectedError
        ? "Apenas administradoras podem criar convites nesta viagem."
        : "Não foi possível criar o convite. Tente novamente.",
    };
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
    revalidatePath("/trips/[tripSlug]/members", "page");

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
  let tripSlug: string;

  try {
    const tripId = await acceptInvitation(token);
    tripSlug = (await prisma.trip.findUniqueOrThrow({ where: { id: tripId }, select: { slug: true } })).slug;
  } catch (error) {
    logUnexpectedError("members.redeemInvitation", error);
    if (error instanceof EmailNotVerifiedError) {
      return { error: "Seu e-mail não foi confirmado. Entre novamente com o Google para aceitar o convite." };
    }
    if (error instanceof ArchivedTripError) {
      return { error: "Esta viagem foi arquivada e não aceita novas participantes. Se precisa entrar nela, fale com as administradoras da viagem." };
    }
    return { error: "Este convite expirou, já foi usado ou é inválido." };
  }

  revalidatePath("/trips/[tripSlug]/members", "page");
  redirect(`/trips/${tripSlug}/members`);
}
