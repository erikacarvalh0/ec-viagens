import { cookies } from "next/headers";

/** Short-lived marker set right before a signed-in user starts linking Google. */
export const GOOGLE_LINK_COOKIE = "ecv-google-link";
const LINK_TTL_SECONDS = 10 * 60;

export async function setGoogleLinkIntent(userId: string): Promise<void> {
  (await cookies()).set(GOOGLE_LINK_COOKIE, userId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: LINK_TTL_SECONDS,
  });
}

/**
 * Reads and clears the link intent. It only counts when it names the user of
 * the current session, so a stale or foreign cookie can never link accounts.
 */
export async function consumeGoogleLinkIntent(
  currentUserId: () => Promise<string | undefined>,
): Promise<string | null> {
  const jar = await cookies();
  const intended = jar.get(GOOGLE_LINK_COOKIE)?.value;
  if (!intended) return null;
  jar.delete(GOOGLE_LINK_COOKIE);
  return (await currentUserId()) === intended ? intended : null;
}
