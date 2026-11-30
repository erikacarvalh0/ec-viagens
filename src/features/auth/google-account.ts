import { prisma } from "@/lib/prisma";

export type GoogleIdentity = {
  subject: string | undefined;
  email: unknown;
  emailVerified: unknown;
  name: unknown;
};

/** Where Auth.js sends the browser when a Google sign-in is refused (no session is created). */
export const GOOGLE_REDIRECTS = {
  unverified: "/login?error=GoogleUnverified",
  emailInUse: "/login?error=GoogleEmailInUse",
  failed: "/login?error=GoogleFailed",
  linkInUse: "/settings/profile?google=in-use",
  linkFailed: "/settings/profile?google=failed",
} as const;

/**
 * Decides whether a Google sign-in may proceed. Returns true to continue or a
 * redirect path to refuse.
 *
 * - A known Google subject signs in to its linked account.
 * - With an explicit link intent from a signed-in user (`linkUserId`), the
 *   subject is attached to that account.
 * - Otherwise a new account is created, but an existing account with the same
 *   email is never linked silently: its owner must link from "Meu perfil".
 */
export async function authorizeGoogleSignIn(
  identity: GoogleIdentity,
  linkUserId: string | null,
): Promise<true | string> {
  const { subject } = identity;
  if (identity.emailVerified !== true || typeof identity.email !== "string" || !subject) {
    return linkUserId ? GOOGLE_REDIRECTS.linkFailed : GOOGLE_REDIRECTS.unverified;
  }

  const linked = await prisma.user.findUnique({ where: { googleSubject: subject }, select: { id: true } });
  if (linked) {
    if (linkUserId && linked.id !== linkUserId) return GOOGLE_REDIRECTS.linkInUse;
    return true;
  }

  if (linkUserId) {
    const attached = await prisma.user.updateMany({
      where: { id: linkUserId, googleSubject: null },
      data: { googleSubject: subject },
    }).catch(() => ({ count: 0 }));
    return attached.count === 1 ? true : GOOGLE_REDIRECTS.linkFailed;
  }

  const email = identity.email.trim().toLowerCase();
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    return GOOGLE_REDIRECTS.emailInUse;
  }

  const name = typeof identity.name === "string" && identity.name.trim() ? identity.name.trim().slice(0, 100) : email;
  try {
    await prisma.user.create({
      data: { googleSubject: subject, email, name, passwordHash: "", emailVerifiedAt: new Date() },
    });
    return true;
  } catch {
    return GOOGLE_REDIRECTS.failed;
  }
}
