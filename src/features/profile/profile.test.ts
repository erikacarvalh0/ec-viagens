import { redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userId: vi.fn(),
  update: vi.fn(),
  findUnique: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ requireUserId: mocks.userId }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { update: mocks.update, findUnique: mocks.findUnique } } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { updateProfile } from "./profile";

describe("member profile", () => {
  beforeEach(() => {
    mocks.userId.mockResolvedValue("user-1");
    mocks.update.mockResolvedValue({ id: "user-1" });
    mocks.findUnique.mockResolvedValue({ cpf: null });
  });

  it("updates only the authenticated user's profile", async () => {
    await expect(updateProfile({ name: "Ana", city: "São Paulo", state: "SP", whatsapp: "5511999999999", cpf: "" }))
      .resolves.toEqual({ success: true, error: "" });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { name: "Ana", city: "São Paulo", state: "SP", whatsapp: "5511999999999", cpf: null },
    });
    expect(mocks.revalidate).toHaveBeenCalledWith("/settings/profile");
  });

  it("allows clearing optional fields", async () => {
    mocks.findUnique.mockResolvedValue({ cpf: "52998224725" });
    await updateProfile({ name: "Ana", city: "", state: "", whatsapp: "", cpf: "" });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { name: "Ana", city: null, state: null, whatsapp: null, cpf: null, asaasCustomerId: null },
    });
  });

  it("rejects invalid WhatsApp numbers", async () => {
    const result = await updateProfile({ name: "Ana", city: "", state: "", whatsapp: "abc", cpf: "" });
    expect(result.error).toBeTruthy();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("stores the CPF as digits and drops the Asaas customer created with another CPF", async () => {
    mocks.findUnique.mockResolvedValue({ cpf: "11144477735" });
    await updateProfile({ name: "Ana", city: "", state: "", whatsapp: "", cpf: "529.982.247-25" });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: expect.objectContaining({ cpf: "52998224725", asaasCustomerId: null }),
    });
  });

  it("keeps the Asaas customer when the CPF is unchanged", async () => {
    mocks.findUnique.mockResolvedValue({ cpf: "52998224725" });
    await updateProfile({ name: "Ana", city: "", state: "", whatsapp: "", cpf: "529.982.247-25" });
    expect(mocks.update.mock.calls[0][0].data).not.toHaveProperty("asaasCustomerId");
  });

  it("rejects invalid CPFs", async () => {
    const result = await updateProfile({ name: "Ana", city: "", state: "", whatsapp: "", cpf: "123.456.789-00" });
    expect(result.error).toBe("CPF inválido. Confira os 11 dígitos.");
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects missing names", async () => {
    const result = await updateProfile({ name: "", city: "", state: "", whatsapp: "", cpf: "" });
    expect(result.error).toBeTruthy();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("sends unauthenticated updates to the login page", async () => {
    mocks.userId.mockImplementation(async () => redirect("/login"));
    await expect(
      updateProfile({ name: "Ana", city: "", state: "", whatsapp: "", cpf: "" }),
    ).rejects.toMatchObject({ digest: expect.stringContaining("NEXT_REDIRECT") });
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
