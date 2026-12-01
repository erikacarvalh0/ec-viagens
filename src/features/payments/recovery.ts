"use server";

import { revalidatePath } from "next/cache";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { ExpectedError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { createChargePaymentLink, deactivateAsaasPaymentLink } from "./asaas";
import { syncChargeWithAsaas } from "./sync";

/**
 * Admin fallback for a charge whose link was never saved (Asaas failed while
 * issuing it) or whose status looks stale (a webhook that never arrived).
 */
export async function recoverCharge(
  tripId: string,
  chargeId: string,
): Promise<ActionState> {
  let generating = false;
  try {
    await requireTripAdmin(tripId);

    const charge = await prisma.charge.findFirst({
      where: { id: chargeId, plan: { tripId } },
      include: {
        plan: { include: { trip: { select: { name: true } } } },
        member: { select: { user: { select: { name: true } } } },
        _count: { select: { installments: true } },
      },
    });

    if (!charge) {
      return { error: "Cobrança não encontrada nesta viagem." };
    }

    if (charge.status === "CANCELLED" || charge.status === "REFUNDED") {
      return { error: "Esta cobrança foi cancelada ou reembolsada." };
    }

    // Charges from before payment links have payments but no link: only sync them.
    if (charge.asaasPaymentLinkId || charge._count.installments > 0) {
      const result = await syncChargeWithAsaas(charge.id);
      if (result === "divergent") {
        return { error: "Os valores no Asaas não correspondem à cobrança. Confira no painel do Asaas." };
      }
    } else {
      generating = true;
      // If an earlier attempt created a link but never saved it, nobody has its URL, so a new one is safe.
      const link = await createChargePaymentLink({
        chargeId: charge.id,
        amountCents: charge.amountCents,
        maxInstallments: charge.plan.maxInstallments,
        tripName: charge.plan.trip.name,
        planName: charge.plan.name,
        memberName: charge.member.user.name,
      });
      // Claim only an unlinked charge: a concurrent attempt may have linked it first.
      const claimed = await prisma.charge.updateMany({
        where: { id: charge.id, asaasPaymentLinkId: null },
        data: { asaasPaymentLinkId: link.id, paymentUrl: link.url },
      });
      if (claimed.count !== 1) {
        await deactivateAsaasPaymentLink(link.id).catch(() => undefined);
        return { error: "A cobrança foi atualizada por outra operação. Atualize a página." };
      }
    }

    revalidatePath("/trips/[tripSlug]/payments", "page");
    return { error: "", success: true };
  } catch (error) {
    logUnexpectedError("payments.recoverCharge", error);
    if (error instanceof ExpectedError) return { error: "Apenas administradoras podem atualizar cobranças." };
    return {
      error: generating
        ? "Não foi possível gerar o link no Asaas. Tente novamente mais tarde."
        : "Não foi possível consultar o Asaas. Tente novamente mais tarde.",
    };
  }
}
