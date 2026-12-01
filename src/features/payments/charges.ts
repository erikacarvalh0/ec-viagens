"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { brazilDate, calendarDateToUtcNoon } from "@/lib/dates";
import { logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { createChargePaymentLink, deactivateAsaasPaymentLink } from "./asaas";

export type IssueChargesState = ActionState & { issued?: number };

/** Asaas requests in flight at once: fast enough for a whole group, gentle on rate limits. */
const CONCURRENT_LINKS = 4;

const chargeInputSchema = z.object({
  planId: z.string().min(1),
  memberIds: z.array(z.string().min(1)).min(1).max(200),
  dueAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).refine((input) => {
  const date = calendarDateToUtcNoon(input.dueAt);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === input.dueAt;
}, { path: ["dueAt"], message: "Data de vencimento inválida." });

function listNames(names: string[]) {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names.at(-1)}` : names[0];
}

/** Issues one charge, with its own payment link, for each selected participant. */
export async function issueCharges(
  tripId: string,
  _previous: IssueChargesState,
  formData: FormData,
): Promise<IssueChargesState> {
  const parsed = chargeInputSchema.safeParse({
    planId: formData.get("planId"),
    memberIds: [...new Set(formData.getAll("memberId"))],
    dueAt: formData.get("dueAt"),
  });

  if (!parsed.success) {
    return { error: "Selecione um plano, ao menos uma participante e uma data válida." };
  }

  let members: Array<{ id: string; user: { name: string } }>;
  let plan: { id: string; name: string; amountCents: number; maxInstallments: number; trip: { name: string } } | null;
  try {
    await requireTripAdmin(tripId);

    [plan, members] = await Promise.all([
      prisma.paymentPlan.findFirst({
        where: { id: parsed.data.planId, tripId },
        select: { id: true, name: true, amountCents: true, maxInstallments: true, trip: { select: { name: true } } },
      }),
      prisma.tripMember.findMany({
        where: { id: { in: parsed.data.memberIds }, tripId },
        select: { id: true, user: { select: { name: true } } },
        orderBy: { user: { name: "asc" } },
      }),
    ]);
  } catch (error) {
    logUnexpectedError("payments.issueCharges", error);
    return { error: "Não foi possível emitir as cobranças. Verifique suas permissões." };
  }

  if (!plan || members.length !== parsed.data.memberIds.length) {
    return { error: "Plano ou participante não pertence a esta viagem." };
  }

  const selectedPlan = plan;
  const dueAt = calendarDateToUtcNoon(parsed.data.dueAt);
  // Monthly reminders fall on the day the participant was added to the plan.
  const reminderDay = Number(brazilDate(new Date()).slice(8, 10));
  const failed: string[] = [];

  async function issueFor(member: { id: string; user: { name: string } }) {
    try {
      // A retry reuses the charge an attempt saved without a link, instead of
      // charging twice. Nobody has that charge's link, so a new one is safe.
      const unlinked = await prisma.charge.findFirst({
        where: {
          paymentPlanId: selectedPlan.id,
          memberId: member.id,
          status: "PENDING",
          asaasPaymentLinkId: null,
          installments: { none: {} },
        },
        select: { id: true },
      });
      // Saved first so the link can carry this charge's ID to every Asaas payment.
      const charge = unlinked
        ? await prisma.charge.update({ where: { id: unlinked.id }, data: { dueAt, reminderDay } })
        : await prisma.charge.create({
          data: {
            paymentPlanId: selectedPlan.id,
            memberId: member.id,
            amountCents: selectedPlan.amountCents,
            dueAt,
            reminderDay,
            status: "PENDING",
          },
        });
      const link = await createChargePaymentLink({
        chargeId: charge.id,
        amountCents: selectedPlan.amountCents,
        maxInstallments: selectedPlan.maxInstallments,
        tripName: selectedPlan.trip.name,
        planName: selectedPlan.name,
        memberName: member.user.name,
      });
      // Claim only an unlinked charge: "Gerar link de pagamento" may have linked it meanwhile.
      const claimed = await prisma.charge.updateMany({
        where: { id: charge.id, asaasPaymentLinkId: null },
        data: { asaasPaymentLinkId: link.id, paymentUrl: link.url },
      });
      if (claimed.count !== 1) await deactivateAsaasPaymentLink(link.id).catch(() => undefined);
    } catch (error) {
      logUnexpectedError("payments.issueCharges", error);
      failed.push(member.user.name);
    }
  }

  for (let index = 0; index < members.length; index += CONCURRENT_LINKS) {
    await Promise.all(members.slice(index, index + CONCURRENT_LINKS).map(issueFor));
  }

  const issued = members.length - failed.length;
  // Even when every link failed, the charges were saved and now show without a link.
  revalidatePath("/trips/[tripSlug]/payments", "page");
  return {
    error: failed.length
      ? `Não foi possível gerar o link para ${listNames(failed.sort((a, b) => a.localeCompare(b, "pt-BR")))}. A cobrança fica na lista sem link: emita de novo ou use “Gerar link de pagamento” nela, sem duplicar.`
      : "",
    success: issued > 0,
    issued,
  };
}
