"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { calendarDateToUtcNoon } from "@/lib/dates";
import { logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { createAsaasCustomer, createAsaasPayment } from "./asaas";

const chargeInputSchema = z.object({
  planId: z.string().min(1),
  memberId: z.string().min(1),
  dueAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).refine((input) => {
  const date = calendarDateToUtcNoon(input.dueAt);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === input.dueAt;
}, { path: ["dueAt"], message: "Data de vencimento inválida." });

type AsaasCustomerOwner = {
  id: string;
  name: string;
  email: string;
  cpf: string;
  asaasCustomerId: string | null;
};

/**
 * Reuses the participant's Asaas customer or creates and stores one; Asaas
 * itself accepts duplicate customers.
 */
async function asaasCustomerFor(user: AsaasCustomerOwner): Promise<string> {
  if (user.asaasCustomerId) return user.asaasCustomerId;

  const created = await createAsaasCustomer({ name: user.name, email: user.email, cpfCnpj: user.cpf });
  // Only fill an empty slot: a concurrent charge may have stored a customer first.
  const stored = await prisma.user.updateMany({
    where: { id: user.id, asaasCustomerId: null, cpf: user.cpf },
    data: { asaasCustomerId: created },
  });
  if (stored.count === 1) return created;

  const current = await prisma.user.findUnique({ where: { id: user.id }, select: { asaasCustomerId: true } });
  return current?.asaasCustomerId ?? created;
}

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
      }),
      prisma.tripMember.findFirst({
        where: { id: parsed.data.memberId, tripId },
        select: {
          id: true,
          user: { select: { id: true, name: true, email: true, cpf: true, asaasCustomerId: true } },
        },
      }),
    ]);

    if (!plan || !member) {
      return { error: "Plano ou participante não pertence a esta viagem." };
    }

    if (!member.user.cpf) {
      return {
        error: `${member.user.name} ainda não informou o CPF. Peça para a participante preencher em Meu perfil antes de emitir a cobrança.`,
      };
    }

    // Resolved before the local charge exists, so an Asaas refusal leaves nothing to recover.
    const customer = await asaasCustomerFor({ ...member.user, cpf: member.user.cpf });

    // Save locally before creating the payment so its external reference is traceable.
    const charge = await prisma.charge.create({
      data: {
        paymentPlanId: plan.id,
        memberId: member.id,
        amountCents: plan.amountCents,
        dueAt: calendarDateToUtcNoon(parsed.data.dueAt),
        status: "PENDING",
      },
    });

    const payment = await createAsaasPayment({
      customer,
      value: plan.amountCents / 100,
      dueDate: parsed.data.dueAt,
      externalReference: charge.id,
    });

    await prisma.charge.update({
      where: { id: charge.id },
      data: {
        asaasPaymentId: payment.id,
        paymentUrl: payment.invoiceUrl,
      },
    });
  } catch (error) {
    logUnexpectedError("payments.issueCharge", error);
    return {
      error: "Não foi possível emitir a cobrança. Verifique a configuração do Asaas e as cobranças pendentes antes de tentar novamente.",
    };
  }

  revalidatePath(`/trips/${tripId}/payments`);
  return { error: "", success: true };
}
