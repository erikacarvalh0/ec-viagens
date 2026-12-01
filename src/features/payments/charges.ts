"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { calendarDateToUtcNoon } from "@/lib/dates";
import { logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { createChargePaymentLink } from "./asaas";

const chargeInputSchema = z.object({
  planId: z.string().min(1),
  memberId: z.string().min(1),
  dueAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).refine((input) => {
  const date = calendarDateToUtcNoon(input.dueAt);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === input.dueAt;
}, { path: ["dueAt"], message: "Data de vencimento inválida." });

export async function issueCharge(
  tripId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = chargeInputSchema.safeParse({
    planId: formData.get("planId"),
    memberId: formData.get("memberId"),
    dueAt: formData.get("dueAt"),
  });

  if (!parsed.success) {
    return { error: "Selecione um plano, uma participante e uma data válida." };
  }

  try {
    await requireTripAdmin(tripId);

    const [plan, member] = await Promise.all([
      prisma.paymentPlan.findFirst({
        where: { id: parsed.data.planId, tripId },
        include: { trip: { select: { name: true } } },
      }),
      prisma.tripMember.findFirst({
        where: { id: parsed.data.memberId, tripId },
        select: { id: true, user: { select: { name: true } } },
      }),
    ]);

    if (!plan || !member) {
      return { error: "Plano ou participante não pertence a esta viagem." };
    }

    // Saved first so the link can carry this charge's ID to every Asaas payment.
    const charge = await prisma.charge.create({
      data: {
        paymentPlanId: plan.id,
        memberId: member.id,
        amountCents: plan.amountCents,
        dueAt: calendarDateToUtcNoon(parsed.data.dueAt),
        status: "PENDING",
      },
    });

    const link = await createChargePaymentLink({
      chargeId: charge.id,
      amountCents: plan.amountCents,
      maxInstallments: plan.maxInstallments,
      tripName: plan.trip.name,
      planName: plan.name,
      memberName: member.user.name,
    });

    await prisma.charge.update({
      where: { id: charge.id },
      data: { asaasPaymentLinkId: link.id, paymentUrl: link.url },
    });
  } catch (error) {
    logUnexpectedError("payments.issueCharge", error);
    return {
      error: "Não foi possível gerar o link no Asaas. Se a cobrança aparecer na lista sem link, use “Gerar link de pagamento” nela.",
    };
  }

  revalidatePath(`/trips/${tripId}/payments`);
  return { error: "", success: true };
}
