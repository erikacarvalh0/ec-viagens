"use server";

import { revalidatePath } from "next/cache";

import { isPrismaError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

import { profileSchema, type ProfileDraft } from "./schema";

export async function updateProfile(draft: ProfileDraft) {
  const result = profileSchema.safeParse(draft);
  if (!result.success) return { success: false, error: result.error.issues[0]?.message ?? "Dados inválidos." };
  try {
    const userId = await requireUserId();
    const cpf = result.data.cpf || null;
    const current = await prisma.user.findUnique({ where: { id: userId }, select: { cpf: true } });
    await prisma.user.update({
      where: { id: userId },
      data: {
        name: result.data.name,
        city: result.data.city || null,
        state: result.data.state || null,
        whatsapp: result.data.whatsapp || null,
        cpf,
        // The stored Asaas customer was created with the old CPF; the next charge creates a new one.
        ...(current?.cpf !== cpf ? { asaasCustomerId: null } : {}),
      },
    });
    revalidatePath("/settings/profile");
    revalidatePath("/settings/notifications");
    revalidatePath("/dashboard");
    return { success: true, error: "" };
  } catch (error) {
    // A duplicate WhatsApp number is expected; anything else is logged.
    if (!isPrismaError(error, "P2002")) logUnexpectedError("profile.updateProfile", error);
    return { success: false, error: "Não foi possível atualizar o perfil. Verifique se o WhatsApp já está cadastrado." };
  }
}
