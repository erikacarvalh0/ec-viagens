import { afterEach, describe, expect, it, vi } from "vitest";

import { googleProfileMessage, googleSignInEnabled, loginErrorMessage } from "./google";

afterEach(() => vi.unstubAllEnvs());

describe("Google sign-in helpers", () => {
  it("is enabled only with both OAuth credentials", () => {
    vi.stubEnv("AUTH_GOOGLE_ID", "id");
    vi.stubEnv("AUTH_GOOGLE_SECRET", "");
    expect(googleSignInEnabled()).toBe(false);
    vi.stubEnv("AUTH_GOOGLE_SECRET", "secret");
    expect(googleSignInEnabled()).toBe(true);
  });

  it("maps known login errors and hides unknown ones behind a generic message", () => {
    expect(loginErrorMessage(null)).toBe("");
    expect(loginErrorMessage("GoogleEmailInUse")).toContain("conecte o Google em Meu perfil");
    expect(loginErrorMessage("AccessDenied")).toBe("Não foi possível concluir o login. Tente novamente.");
    expect(loginErrorMessage("<script>")).toBe("Não foi possível concluir o login. Tente novamente.");
  });

  it("maps profile link results", () => {
    expect(googleProfileMessage("linked")).toMatchObject({ ok: true });
    expect(googleProfileMessage("in-use")).toMatchObject({ ok: false });
    expect(googleProfileMessage("anything-else")).toBeNull();
    expect(googleProfileMessage(undefined)).toBeNull();
  });
});
