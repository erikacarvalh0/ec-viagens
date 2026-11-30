import { Prisma } from "@prisma/client";
import { unstable_rethrow } from "next/navigation";

/**
 * A failure caused by the request rather than by a bug or an outage, such as
 * a missing trip permission or a broken business rule. Catch blocks may turn
 * it into a user message without logging it.
 */
export class ExpectedError extends Error {
  override name = "ExpectedError";
}

/**
 * A failure reported by an external API. `details` is logged, so it must only
 * hold non-personal data: the HTTP status and the provider's error codes.
 */
export class ExternalServiceError extends Error {
  override name = "ExternalServiceError";

  constructor(message: string, readonly details: { status?: number; codes?: string[] } = {}) {
    super(message);
  }
}

export function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

/**
 * Call at the top of a catch block that turns failures into a user message.
 *
 * Re-throws Next.js control flow (redirect(), notFound()) so it is not
 * swallowed, and logs anything that is not an ExpectedError so bugs and
 * outages stay visible in the server logs.
 */
export function logUnexpectedError(context: string, error: unknown): void {
  unstable_rethrow(error);
  if (error instanceof ExpectedError) return;

  // Like the other operational logs, skip the message: Prisma and provider
  // errors can include personal data from the request. The error name, Prisma
  // code and stack frames are enough to find the failure.
  console.error(JSON.stringify({
    event: "unexpected_error",
    context,
    name: error instanceof Error ? error.name : typeof error,
    code: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined,
    details: error instanceof ExternalServiceError ? error.details : undefined,
    stack: error instanceof Error
      ? error.stack?.split("\n").slice(1, 6).map((line) => line.trim())
      : undefined,
  }));
}
