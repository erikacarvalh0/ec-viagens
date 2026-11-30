import { redirect } from "next/navigation";

import { loginHref } from "@/features/auth/redirects";

/** Accounts are created on the first Google sign-in; old links land on /login. */
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const { callbackUrl } = await searchParams;
  redirect(loginHref(typeof callbackUrl === "string" ? callbackUrl : ""));
}
