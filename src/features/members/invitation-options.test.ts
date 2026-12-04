import { describe, expect, it } from "vitest";
import { defaultInvitationDate, parseInvitationOptions } from "./invitation-options";

const now = new Date("2026-12-02T15:00:00Z");
function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("invitation options", () => {
  it("defaults to seven calendar days and individual mode", () => {
    expect(defaultInvitationDate(now)).toBe("2026-12-09");
    expect(parseInvitationOptions(form({}), now)).toEqual({
      shared: false, maxUses: null, expiresAt: new Date("2026-12-10T02:59:59.999Z"),
    });
  });
  it("supports unlimited and limited shared invitations", () => {
    expect(parseInvitationOptions(form({ type: "shared" }), now).maxUses).toBeNull();
    expect(parseInvitationOptions(form({ type: "shared", maxUses: "20" }), now).maxUses).toBe(20);
  });
  it.each(["0", "-1", "1.5", "abc", "2147483648"])("rejects invalid capacity %s", (maxUses) => {
    expect(() => parseInvitationOptions(form({ type: "shared", maxUses }), now)).toThrow();
  });
  it.each(["2026-12-01", "2026-02-30", "invalid"])("rejects invalid expiry %s", (expiresAt) => {
    expect(() => parseInvitationOptions(form({ expiresAt }), now)).toThrow();
  });
  it("ignores capacity for individual invitations", () => {
    expect(parseInvitationOptions(form({ type: "individual", maxUses: "20" }), now).maxUses).toBeNull();
  });
});
