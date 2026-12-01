import { describe, expect, it } from "vitest";

import { GET, generateStaticParams } from "./route";

const call = (uf: string) => GET(new Request(`http://localhost/api/locations/${uf}`), { params: Promise.resolve({ uf }) });

describe("GET /api/locations/[uf]", () => {
  it("builds one page per state", () => {
    expect(generateStaticParams()).toHaveLength(27);
    expect(generateStaticParams()).toContainEqual({ uf: "SP" });
  });

  it("returns the state's cities with their DDD, capital first", async () => {
    const response = await call("RJ");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("public");
    const { cities } = await response.json();
    expect(cities[0]).toEqual(["Rio de Janeiro", "21"]);
    expect(cities).toContainEqual(["Niterói", "21"]);
  });

  it("rejects unknown states", async () => {
    expect((await call("XX")).status).toBe(404);
    expect((await call("rj")).status).toBe(404);
  });
});
