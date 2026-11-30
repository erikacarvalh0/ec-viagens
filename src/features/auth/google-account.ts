import { isPrismaError, logUnexpectedError } from "@/lib/errors";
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
} as const;

/**
 * Decides whether a Google sign-in may proceed. Returns true to continue or a
 * redirect path to refuse.
 *
 * - A known Google subject signs in to its account.
 * - Otherwise a new account is created. An existing account with the same
 *   email but no Google identity is never taken over by email alone.
 */
export async function authorizeGoogleSignIn(identity: GoogleIdentity): Promise<true | string> {
  const { subject } = identity;
  if (identity.emailVerified !== true || typeof identity.email !== "string" || !subject) {
    return GOOGLE_REDIRECTS.unverified;
  }

  const linked = await prisma.user.findUnique({ where: { googleSubject: subject }, select: { id: true } });
  if (linked) return true;

  const email = identity.email.trim().toLowerCase();
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    return GOOGLE_REDIRECTS.emailInUse;
  }

  const name = typeof identity.name === "string" && identity.name.trim() ? identity.name.trim().slice(0, 100) : email;
  try {
    await prisma.user.create({
      data: { googleSubject: subject, email, name, emailVerifiedAt: new Date() },
    });
    return true;
  } catch (error) {
    if (!isPrismaError(error, "P2002")) logUnexpectedError("auth.authorizeGoogleSignIn", error);
    return GOOGLE_REDIRECTS.failed;
  }
}
