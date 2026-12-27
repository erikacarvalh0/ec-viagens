import { prisma } from "@/lib/prisma";

import { createChargePaymentLink, deactivateAsaasPaymentLink } from "./asaas";

/**
 * Creates an Asaas payment link for a charge without one and saves it. Only an
 * unlinked charge is claimed: when another operation linked it meanwhile, the
 * new link is closed, so a charge never has two open links, and this returns
 * false.
 */
export async function linkCharge(input: Parameters<typeof createChargePaymentLink>[0]): Promise<boolean> {
  const link = await createChargePaymentLink(input);
  const claimed = await prisma.charge.updateMany({
    where: { id: input.chargeId, asaasPaymentLinkId: null },
    data: { asaasPaymentLinkId: link.id, paymentUrl: link.url },
  });
  if (claimed.count === 1) return true;
  await deactivateAsaasPaymentLink(link.id).catch(() => undefined);
  return false;
}
