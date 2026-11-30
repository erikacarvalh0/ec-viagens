"use server";

import { Prisma } from "@prisma/client";
import { AuthError, CredentialsSignin } from "next-auth";
import { redirect } from "next/navigation";

import { signIn, signOut } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

import { requestEmailVerification } from "./email-verification";
import { loginSchema, registrationSchema } from "./schemas";
import { authCallbackPath } from "./redirects";

export type AuthActionState = {
  error: string;
};

export async function register(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const result = registrationSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!result.success) {
    return { error: "Verifique os dados. A senha deve ter pelo menos 12 caracteres." };
  }

  let userId: string;
  try {
    const user = await prisma.user.create({
      data: {
        name: result.data.name,
        email: result.data.email,
        passwordHash: await hashPassword(result.data.password),
      },
    });
    userId = user.id;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "Este e-mail já está cadastrado." };
    }

    return { error: "Não foi possível criar a conta. Tente novamente." };
  }

  // Delivery failure must not turn a successfully created account into a signup error.
  await requestEmailVerification(userId).catch(() => undefined);

  const callbackUrl = authCallbackPath(String(formData.get("callbackUrl") ?? ""));
  const params = new URLSearchParams({ registered: "1" });
  if (callbackUrl !== "/dashboard") params.set("callbackUrl", callbackUrl);
  redirect(`/login?${params.toString()}`);
}

export async function login(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const result = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!result.success) {
    return { error: "Informe um e-mail e uma senha válidos." };
  }

  const callbackUrl = String(formData.get("callbackUrl") ?? "");
  const redirectTo = authCallbackPath(callbackUrl);

  try {
    await signIn("credentials", {
      ...result.data,
      redirect: false,
    });
  } catch (error) {
    if (error instanceof CredentialsSignin && error.code === "rate_limited") {
      return { error: "Muitas tentativas de login. Aguarde 15 minutos e tente novamente." };
    }

    if (error instanceof AuthError) {
      return { error: "E-mail ou senha inválidos." };
    }

    throw error;
  }

  redirect(redirectTo);
}

export async function logout() {
  await signOut({ redirectTo: "/login" });
}
