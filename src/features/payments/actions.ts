"use server";

import { revalidatePath } from "next/cache";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { deactivateAsaasPaymentLink, listAsaasPaymentsForCharge } from "./asaas";
import { paymentPlanSchema } from "./schema";
import { syncChargeWithAsaas } from "./sync";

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

  revalidatePath("/trips/[tripSlug]/payments", "page");
  return { error: "", success: true };
}

const PLAN_WITH_PAYMENTS = "Este plano tem cobranças com pagamento no Asaas e não pode ser excluído.";

/**
 * Deletes a plan and its charges, but only while none of them has been bought:
 * paid charges are financial history. Their Asaas links are closed first so
 * nobody pays a charge that no longer exists.
 */
export async function deletePaymentPlan(tripId: string, planId: string): Promise<ActionState> {
  try {
    await requireTripAdmin(tripId);

    const plan = await prisma.paymentPlan.findFirst({
      where: { id: planId, tripId },
      select: {
        id: true,
        charges: {
          select: { id: true, status: true, asaasPaymentLinkId: true, _count: { select: { installments: true } } },
        },
      },
    });

    if (!plan) {
      return { error: "Plano não encontrado nesta viagem." };
    }

    const links = plan.charges.flatMap((charge) =>
      charge.asaasPaymentLinkId ? [{ chargeId: charge.id, linkId: charge.asaasPaymentLinkId }] : []);
    if (plan.charges.some((charge) => charge._count.installments > 0 || charge.status === "PAID" || charge.status === "REFUNDED")) {
      return { error: PLAN_WITH_PAYMENTS };
    }

    // A purchase whose webhook has not arrived yet is only visible in Asaas.
    const bought = [];
    for (const { chargeId } of links) {
      if ((await listAsaasPaymentsForCharge(chargeId)).length) bought.push(chargeId);
    }
    if (bought.length) {
      for (const chargeId of bought) await syncChargeWithAsaas(chargeId);
      return { error: PLAN_WITH_PAYMENTS };
    }

    for (const { linkId } of links) {
      await deactivateAsaasPaymentLink(linkId);
    }

    const deleted = await prisma.$transaction(async (transaction) => {
      // Waits for any webhook sync holding these charges, then re-checks for installments it stored.
      await transaction.$queryRaw`SELECT "id" FROM "Charge" WHERE "paymentPlanId" = ${plan.id} FOR UPDATE`;
      const installments = await transaction.chargeInstallment.count({
        where: { charge: { paymentPlanId: plan.id } },
      });
      if (installments) return false;
      await transaction.paymentPlan.delete({ where: { id: plan.id } });
      return true;
    });

    if (!deleted) {
      return { error: PLAN_WITH_PAYMENTS };
    }
  } catch (error) {
    logUnexpectedError("payments.deletePaymentPlan", error);
    return { error: "Não foi possível excluir o plano. Tente novamente." };
  }

  revalidatePath("/trips/[tripSlug]/payments", "page");
  return { error: "", success: true };
}
