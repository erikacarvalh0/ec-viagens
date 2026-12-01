"use server";

import { revalidatePath } from "next/cache";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { paymentPlanSchema } from "./schema";

export async function createPaymentPlan(
  tripId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = paymentPlanSchema.safeParse({
    name: formData.get("name"),
    amount: formData.get("amount"),
    dueDay: formData.get("dueDay") ?? "",
    maxInstallments: formData.get("maxInstallments") ?? undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  try {
    await requireTripAdmin(tripId);

    await prisma.paymentPlan.create({
      data: {
        tripId,
        ...parsed.data,
      },
    });
  } catch (error) {
    logUnexpectedError("payments.createPaymentPlan", error);
    return { error: "Não foi possível criar o plano. Verifique suas permissões." };
  }

  revalidatePath(`/trips/${tripId}/payments`);
  return { error: "", success: true };
}
