import { describe, expect, it } from "vitest";
import { defaultInvitationDate, invitationFieldErrors, parseInvitationOptions } from "./invitation-options";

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
  describe("field messages", () => {
    it("accepts today and a future date", () => {
      expect(invitationFieldErrors(form({ expiresAt: "2026-12-02" }), now)).toEqual({});
      expect(invitationFieldErrors(form({ type: "shared", maxUses: "5", expiresAt: "2026-12-09" }), now)).toEqual({});
    });
    it("explains an empty, invalid or past date", () => {
      expect(invitationFieldErrors(form({}), now).expiresAt).toBe("Informe a data de expiração.");
      expect(invitationFieldErrors(form({ expiresAt: "2026-02-30" }), now).expiresAt).toBe("Informe uma data válida.");
      expect(invitationFieldErrors(form({ expiresAt: "2026-12-01" }), now).expiresAt).toBe("Escolha hoje ou uma data futura.");
    });
    it.each(["", "0", "1.5", "abc"])("asks for a whole limit of at least 1, not %j", (maxUses) => {
      expect(invitationFieldErrors(form({ type: "shared", maxUses, expiresAt: "2026-12-09" }), now).maxUses)
        .toBe("Informe uma quantidade inteira, de pelo menos 1.");
    });
    it("ignores the limit of an individual invitation", () => {
      expect(invitationFieldErrors(form({ type: "individual", maxUses: "0", expiresAt: "2026-12-09" }), now)).toEqual({});
    });
  });
});
