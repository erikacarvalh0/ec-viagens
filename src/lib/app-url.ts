/** An absolute address in the app, for links sent outside it, or null when NEXT_PUBLIC_APP_URL is not set. */
export function appUrl(path: string): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  return baseUrl ? `${baseUrl}${path}` : null;
}
