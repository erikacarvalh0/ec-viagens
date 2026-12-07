"use server";

import { revalidatePath } from "next/cache";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { ExpectedError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import {
  responsibilitySchema,
  type ResponsibilityInput,
} from "./schema";

async function validateTarget(tripId: string, memberId: string) {
  await requireTripAdmin(tripId);

  const target = await prisma.tripMember.findFirst({
    where: { id: memberId, tripId },
    select: { id: true },
  });

  if (!target) {
    throw new ExpectedError("Member not found in this trip.");
  }
}

export async function assignResponsibility(
  tripId: string,
  memberId: string,
  _previous: ActionState,
  input: ResponsibilityInput,
): Promise<ActionState> {
  const parsed = responsibilitySchema.safeParse(input);

  if (!parsed.success) {
    return { error: "Verifique o título e a descrição (máximo de 500 caracteres)." };
  }

  try {
    await validateTarget(tripId, memberId);

    await prisma.memberTitle.upsert({
      where: {
        memberId_title: { memberId, title: parsed.data.title },
        member: { tripId },
      },
      create: {
        memberId,
        title: parsed.data.title,
        description: parsed.data.description,
      },
      update: { description: parsed.data.description },
    });
  } catch (error) {
    logUnexpectedError("responsibilities.assignResponsibility", error);
    return { error: "Apenas administradoras podem atribuir títulos nesta viagem." };
  }

  revalidatePath("/trips/[tripSlug]/members", "page");
  return { error: "" };
}

export async function removeResponsibility(
  tripId: string,
  memberId: string,
  _previous: ActionState,
  title: ResponsibilityInput["title"],
): Promise<ActionState> {
  if (!responsibilitySchema.shape.title.safeParse(title).success) {
    return { error: "Título inválido." };
  }

  try {
    await validateTarget(tripId, memberId);

    await prisma.memberTitle.deleteMany({
      where: {
        memberId,
        title,
        member: { tripId },
      },
    });
  } catch (error) {
    logUnexpectedError("responsibilities.removeResponsibility", error);
    return { error: "Não foi possível remover este título." };
  }

  revalidatePath("/trips/[tripSlug]/members", "page");
  return { error: "" };
}
