import { describe, expect, it } from "vitest";

import { refuseFileRequest } from "./refusal";

const request = (dest?: string) =>
  new Request("https://viagens.example/api/trips/t/photos/p", { headers: dest ? { "sec-fetch-dest": dest } : {} });

describe("refuseFileRequest", () => {
  it.each([[401, "Unauthorized"], [403, "Forbidden"], [404, "Not found"]] as const)(
    "answers %s to embedded and fetched requests",
    async (status, body) => {
      for (const dest of [undefined, "image", "empty"]) {
        const response = refuseFileRequest(request(dest), status);
        expect(response.status).toBe(status);
        expect(await response.text()).toBe(body);
      }
    },
  );

  it("sends a signed-out person who opened the address to the login", () => {
    const response = refuseFileRequest(request("document"), 401);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://viagens.example/login");
  });

  it.each([403, 404] as const)("shows the not-found page for %s when the address was opened", (status) => {
    const response = refuseFileRequest(request("document"), status);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://viagens.example/nao-encontrada");
  });
});
