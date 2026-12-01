import { createVerify, generateKeyPairSync } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchDrivePhotoPreview,
  getDriveFolder,
  listDrivePhotos,
  parseDriveFolderId,
  resetDriveTokenCache,
} from "./google";

const FOLDER = "1eAq3nJ8q79DHKeCSm406K98FeyJI6Y9r";
const FILE = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const fetchMock = vi.fn();

function tokenResponse() {
  return Response.json({ access_token: "sa-token", expires_in: 3600 });
}

beforeEach(() => {
  resetDriveTokenCache();
  vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "galeria@projeto.iam.gserviceaccount.com");
  // Stored with escaped line breaks, as in most environment variable editors.
  vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n"));
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Drive folder links", () => {
  it.each([
    [`https://drive.google.com/drive/folders/${FOLDER}?hl=pt-br`, FOLDER],
    [`https://drive.google.com/drive/u/1/folders/${FOLDER}`, FOLDER],
    [`https://drive.google.com/open?id=${FOLDER}`, FOLDER],
    [`  ${FOLDER}  `, FOLDER],
    ["https://example.com/drive/folders/1eAq3nJ8q79DHKeCSm406K98FeyJI6Y9r", null],
    ["http://drive.google.com/drive/folders/1eAq3nJ8q79DHKeCSm406K98FeyJI6Y9r", null],
    ["https://drive.google.com/drive/folders/abc' or name contains 'x", null],
    ["pasta da viagem", null],
  ])("reads %s as %s", (input, expected) => {
    expect(parseDriveFolderId(input)).toBe(expected);
  });
});

describe("service account access", () => {
  it("signs a JWT for read-only Drive access and reuses the token", async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse())
      .mockImplementation(async () => Response.json({ id: FOLDER, name: "Fotos", mimeType: "application/vnd.google-apps.folder" }));

    await getDriveFolder(FOLDER);
    await getDriveFolder(FOLDER);

    const tokenCalls = fetchMock.mock.calls.filter(([url]) => url === "https://oauth2.googleapis.com/token");
    expect(tokenCalls).toHaveLength(1);
    const assertion = (tokenCalls[0][1].body as URLSearchParams).get("assertion")!;
    const [header, claims, signature] = assertion.split(".");
    expect(createVerify("RSA-SHA256").update(`${header}.${claims}`).verify(publicKey, signature, "base64url")).toBe(true);
    expect(JSON.parse(Buffer.from(claims, "base64url").toString())).toMatchObject({
      iss: "galeria@projeto.iam.gserviceaccount.com",
      scope: "https://www.googleapis.com/auth/drive.readonly",
      aud: "https://oauth2.googleapis.com/token",
    });
    expect(fetchMock.mock.calls[1][1].headers).toEqual({ Authorization: "Bearer sa-token" });
  });

  it("fails without configuration", async () => {
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", "");
    await expect(getDriveFolder(FOLDER)).rejects.toThrow("not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("Drive folders", () => {
  it("returns null for a folder the service account cannot see", async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(new Response("", { status: 404 }));
    await expect(getDriveFolder(FOLDER)).resolves.toBeNull();
  });

  it("returns null for a file that is not a folder", async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(Response.json({ id: FOLDER, name: "foto.jpg", mimeType: "image/jpeg" }));
    await expect(getDriveFolder(FOLDER)).resolves.toBeNull();
  });

  it("lists the folder's images, newest first", async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(Response.json({
      nextPageToken: "next",
      files: [{
        id: FILE, name: "praia.heic", description: " Pôr do sol ", createdTime: "2026-11-20T18:00:00Z",
        owners: [{ displayName: "Ana" }],
      }],
    }));

    await expect(listDrivePhotos(FOLDER, "token-1")).resolves.toEqual({
      photos: [{ id: FILE, name: "praia.heic", caption: "Pôr do sol", createdAt: new Date("2026-11-20T18:00:00Z"), ownerName: "Ana" }],
      nextPageToken: "next",
    });
    const url = new URL(fetchMock.mock.calls[1][0]);
    expect(url.searchParams.get("q")).toBe(`'${FOLDER}' in parents and trashed = false and mimeType contains 'image/'`);
    expect(url.searchParams.get("orderBy")).toBe("createdTime desc");
    expect(url.searchParams.get("pageToken")).toBe("token-1");
  });
});

describe("photo previews", () => {
  const file = (data: object) => Response.json({
    parents: [FOLDER], mimeType: "image/heic", thumbnailLink: "https://lh3.googleusercontent.com/drive-storage/abc=s220", ...data,
  });

  it("fetches Drive's preview at the requested size, with the service account token", async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(file({}))
      .mockResolvedValueOnce(new Response(new Uint8Array([255, 216]), { headers: { "Content-Type": "image/jpeg" } }));

    const preview = await fetchDrivePhotoPreview(FOLDER, FILE, 1600);

    expect(preview?.status).toBe(200);
    expect(fetchMock.mock.calls[2][0]).toBe("https://lh3.googleusercontent.com/drive-storage/abc=s1600");
    expect(fetchMock.mock.calls[2][1].headers).toEqual({ Authorization: "Bearer sa-token" });
  });

  it("refuses files outside the trip's folder", async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(file({ parents: ["another-folder-id-123"] }));
    await expect(fetchDrivePhotoPreview(FOLDER, FILE, 400)).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("never sends the token to a host other than Google's image host", async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(file({ thumbnailLink: "https://evil.example/abc=s220" }));
    await expect(fetchDrivePhotoPreview(FOLDER, FILE, 400)).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns null for files that are not images or have no preview yet", async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(file({ mimeType: "application/pdf" }));
    await expect(fetchDrivePhotoPreview(FOLDER, FILE, 400)).resolves.toBeNull();
    fetchMock.mockResolvedValueOnce(file({ thumbnailLink: undefined }));
    await expect(fetchDrivePhotoPreview(FOLDER, FILE, 400)).resolves.toBeNull();
  });

  it("rejects malformed IDs before calling Google", async () => {
    await expect(fetchDrivePhotoPreview(FOLDER, "../files", 400)).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
