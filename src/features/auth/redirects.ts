const invitationPath = /^\/invite\/[a-f0-9]{64}$/;

export function authCallbackPath(value: string): string {
  return invitationPath.test(value) ? value : "/dashboard";
}

export function loginHref(callbackUrl: string): string {
  const safePath = authCallbackPath(callbackUrl);
  return safePath === "/dashboard" ? "/login" : `/login?callbackUrl=${encodeURIComponent(safePath)}`;
}
