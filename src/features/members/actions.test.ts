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
import { ArchivedTripError } from "./errors";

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

  it("explains that archived trips cannot get new invitations", async () => {
    mocks.createInvitation.mockRejectedValue(new ArchivedTripError("Archived trips cannot accept new invitations."));

    await expect(generateInvitation("trip-a", { error: "" })).resolves.toEqual({
      error: "Esta viagem está arquivada. Restaure a viagem para criar convites.",
    });
  });

  it("does not blame permissions for unexpected invitation failures", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.createInvitation.mockRejectedValue(new Error("database down"));

    await expect(generateInvitation("trip-a", { error: "" })).resolves.toEqual({
      error: "Não foi possível criar o convite. Tente novamente.",
    });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it("explains that an archived trip no longer accepts members", async () => {
    mocks.acceptInvitation.mockRejectedValue(new ArchivedTripError("Archived trips cannot accept new invitations."));

    await expect(redeemInvitation("token-a", { error: "" })).resolves.toEqual({
      error: "Esta viagem foi arquivada e não aceita novas participantes. Se precisa entrar nela, fale com as administradoras da viagem.",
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

  it("opens the profile after redeeming an invitation", async () => {
    mocks.acceptInvitation.mockResolvedValue("trip-a");

    await expect(redeemInvitation("token-a", { error: "" })).rejects.toThrow("redirect:/settings/profile");
    expect(mocks.acceptInvitation).toHaveBeenCalledWith("token-a");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/trips/[tripSlug]/members", "page");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
  });
});
