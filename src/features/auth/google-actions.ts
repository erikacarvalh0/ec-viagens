"use server";

import { redirect } from "next/navigation";

import { signIn } from "@/lib/auth";

import { googleSignInEnabled } from "./google";
import { authCallbackPath } from "./redirects";

export async function signInWithGoogle(formData: FormData): Promise<void> {
  if (!googleSignInEnabled()) redirect("/login?error=GoogleFailed");
  await signIn("google", { redirectTo: authCallbackPath(String(formData.get("callbackUrl") ?? "")) });
}
