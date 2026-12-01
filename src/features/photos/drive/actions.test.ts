import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ExpectedError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  admin: vi.fn(),
  update: vi.fn(),
  folder: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/features/members/permissions", () => ({ requireTripAdmin: mocks.admin }));
vi.mock("@/lib/prisma", () => ({ prisma: { trip: { update: mocks.update } } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("./google", async (original) => ({
  ...(await original<typeof import("./google")>()),
  getDriveFolder: mocks.folder,
}));

import { linkDriveFolder, unlinkDriveFolder } from "./actions";

const FOLDER = "1eAq3nJ8q79DHKeCSm406K98FeyJI6Y9r";
const form = (folder: string) => {
  const data = new FormData();
  data.set("folder", folder);
  return data;
};
const link = (folder = `https://drive.google.com/drive/folders/${FOLDER}?hl=pt-br`) =>
  linkDriveFolder("trip-1", { error: "" }, form(folder));

describe("linking a Drive folder", () => {
  beforeEach(() => {
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "galeria@projeto.iam.gserviceaccount.com");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", "key");
    mocks.admin.mockReset().mockResolvedValue({ role: "ADMIN" });
    mocks.update.mockReset().mockResolvedValue({});
    mocks.folder.mockReset().mockResolvedValue({ id: FOLDER, name: "Fotos da viagem" });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("saves a folder the service account can read", async () => {
    await expect(link()).resolves.toEqual({ error: "", success: true });
    expect(mocks.folder).toHaveBeenCalledWith(FOLDER);
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "trip-1" }, data: { driveFolderId: FOLDER } });
    expect(mocks.revalidate).toHaveBeenCalledWith("/trips/[tripSlug]/photos", "page");
  });

  it("explains how to share a folder it cannot read", async () => {
    mocks.folder.mockResolvedValue(null);
    await expect(link()).resolves.toEqual({
      error: "Não encontrei essa pasta. Confira o link e se a pasta está compartilhada com galeria@projeto.iam.gserviceaccount.com como Leitor.",
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects anything that is not a Drive folder link", async () => {
    await expect(link("https://example.com/fotos")).resolves.toEqual({ error: "Cole o link de uma pasta do Google Drive." });
    expect(mocks.folder).not.toHaveBeenCalled();
  });

  it("is only for admins", async () => {
    mocks.admin.mockRejectedValue(new ExpectedError("Administrator permissions required."));
    await expect(link()).resolves.toEqual({ error: "Apenas administradoras podem mudar a pasta da galeria." });
    expect(mocks.folder).not.toHaveBeenCalled();
  });

  it("is unavailable until the service account is configured", async () => {
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", "");
    await expect(link()).resolves.toEqual({ error: "A integração com o Google Drive não está configurada." });
  });

  it("reports Drive outages without saving", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.folder.mockRejectedValue(new Error("Drive API request failed (HTTP 503)."));
    await expect(link()).resolves.toEqual({ error: "Não foi possível consultar o Google Drive. Tente novamente em alguns minutos." });
    expect(mocks.update).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("unlinks the folder without touching Drive", async () => {
    await expect(unlinkDriveFolder("trip-1")).resolves.toEqual({ error: "", success: true });
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "trip-1" }, data: { driveFolderId: null } });
    expect(mocks.folder).not.toHaveBeenCalled();
  });
});
