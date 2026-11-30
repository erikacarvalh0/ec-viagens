"use server";

import { redirect } from "next/navigation";

import { signIn } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";

import { googleSignInEnabled } from "./google";
import { setGoogleLinkIntent } from "./google-link";
import { authCallbackPath } from "./redirects";

export async function signInWithGoogle(formData: FormData): Promise<void> {
  if (!googleSignInEnabled()) redirect("/login?error=GoogleFailed");
  await signIn("google", { redirectTo: authCallbackPath(String(formData.get("callbackUrl") ?? "")) });
}

export async function linkGoogleAccount(): Promise<void> {
  if (!googleSignInEnabled()) redirect("/settings/profile?google=failed");
  const userId = await requireUserId();
  await setGoogleLinkIntent(userId);
  await signIn("google", { redirectTo: "/settings/profile?google=linked" });
}

/** Unlinking is refused for Google-only accounts, which would be locked out. */
export async function unlinkGoogleAccount(): Promise<void> {
  const userId = await requireUserId();
  const result = await prisma.user.updateMany({
    where: { id: userId, googleSubject: { not: null }, passwordHash: { not: null } },
    data: { googleSubject: null },
  });
  redirect(`/settings/profile?google=${result.count === 1 ? "unlinked" : "failed"}`);
}
