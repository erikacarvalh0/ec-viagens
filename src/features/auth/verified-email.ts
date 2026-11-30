import { ExpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export class EmailNotVerifiedError extends ExpectedError {
  constructor() {
    super("Email address is not verified.");
    this.name = "EmailNotVerifiedError";
  }
}

export async function isEmailVerified(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { emailVerifiedAt: true },
  });
  return Boolean(user?.emailVerifiedAt);
}

/** Guards actions that expose the account to other people, such as joining a trip. */
export async function requireVerifiedEmail(userId: string): Promise<void> {
  if (!(await isEmailVerified(userId))) throw new EmailNotVerifiedError();
}
