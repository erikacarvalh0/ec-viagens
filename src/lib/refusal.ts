const BODIES = { 401: "Unauthorized", 403: "Forbidden", 404: "Not found" } as const;

/**
 * Refuses a request for a private file. Someone who opened the file's address
 * in the browser tab, rather than seeing it embedded in a page, gets a page
 * instead of a bare error: the login when signed out, otherwise the "not
 * found" page (an address with no page renders it). Embedded and fetched
 * requests get the plain status.
 */
export function refuseFileRequest(request: Request, status: keyof typeof BODIES): Response {
  if (request.headers.get("sec-fetch-dest") === "document") {
    return Response.redirect(new URL(status === 401 ? "/login" : "/nao-encontrada", request.url), 303);
  }
  return new Response(BODIES[status], { status });
}
