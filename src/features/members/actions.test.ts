import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EmailNotVerifiedError } from "@/features/auth/verified-email";
import { ExpectedError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  createInvitation: vi.fn(),
  acceptInvitation: vi.fn(),
  changeMemberRole: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`redirect:${url}`);
  }),
}));

vi.mock("./invitations", () => ({
  createInvitation: mocks.createInvitation,
  acceptInvitation: mocks.acceptInvitation,
}));
vi.mock("./permissions", () => ({ changeMemberRole: mocks.changeMemberRole }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect, unstable_rethrow: vi.fn() }));

import { generateInvitation, redeemInvitation, updateMemberRole } from "./actions";

describe("member actions", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://viagens.example");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("returns a shareable invitation link", async () => {
    mocks.createInvitation.mockResolvedValue("token-a");

    await expect(generateInvitation("trip-a", { error: "" })).resolves.toEqual({
      error: "",
      invitationUrl: "https://viagens.example/invite/token-a",
    });
  });

  it("explains in Portuguese that only administrators can invite", async () => {
    mocks.createInvitation.mockRejectedValue(new ExpectedError("Administrator permissions required."));

    await expect(generateInvitation("trip-a", { error: "" })).resolves.toEqual({
      error: "Apenas administradoras podem criar convites nesta viagem.",
    });
  });

  it("explains in Portuguese when a role cannot change", async () => {
    mocks.changeMemberRole.mockRejectedValue(new ExpectedError("A trip must have at least one administrator."));

    await expect(updateMemberRole("trip-a", "member-a", "MEMBER", { error: "" })).resolves.toEqual({
      error: "Não foi possível alterar o papel. A última administradora não pode deixar de ser admin.",
    });
  });

  it("explains in Portuguese when an invitation cannot be redeemed", async () => {
    mocks.acceptInvitation.mockRejectedValue(new ExpectedError("This invitation has already been used."));

    await expect(redeemInvitation("token-a", { error: "" })).resolves.toEqual({
      error: "Este convite expirou, já foi usado ou é inválido.",
    });
  });

  it("asks unverified users to sign in again", async () => {
    mocks.acceptInvitation.mockRejectedValue(new EmailNotVerifiedError());

    const result = await redeemInvitation("token-a", { error: "" });

    expect(result.error).toContain("Seu e-mail não foi confirmado");
  });

  it("opens the trip after redeeming an invitation", async () => {
    mocks.acceptInvitation.mockResolvedValue("trip-a");

    await expect(redeemInvitation("token-a", { error: "" })).rejects.toThrow("redirect:/trips/trip-a/members");
  });
});
