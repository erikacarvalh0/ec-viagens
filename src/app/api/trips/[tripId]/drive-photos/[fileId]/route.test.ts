import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  member: vi.fn(),
  preview: vi.fn(),
  file: vi.fn(),
  session: vi.fn(),
}));
vi.mock("@/features/members/permissions", () => ({ findTripMembership: mocks.member }));
vi.mock("@/lib/auth", () => ({ auth: mocks.session }));
vi.mock("@/features/photos/drive/google", () => ({
  THUMBNAIL_SIZES: { thumb: 400, large: 1600 },
  fetchDrivePhotoPreview: mocks.preview,
  fetchDrivePhotoFile: mocks.file,
}));

import { GET } from "./route";

const context = { params: Promise.resolve({ tripId: "trip-1", fileId: "file-1" }) };
const request = (query = "") => new Request(`http://localhost/api/trips/trip-1/drive-photos/file-1${query}`);

describe("Drive photo previews", () => {
  beforeEach(() => {
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "galeria@projeto.iam.gserviceaccount.com");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", "key");
    mocks.session.mockResolvedValue({ user: { id: "user-1" } });
    mocks.member.mockResolvedValue({ userId: "user-1", trip: { driveFolderId: "folder-1" } });
    mocks.preview.mockReset().mockResolvedValue(new Response(new Uint8Array([255, 216]), { headers: { "Content-Type": "image/jpeg" } }));
  });
  afterEach(() => vi.unstubAllEnvs());

  it("serves the thumbnail of a photo of the trip's folder, cached privately", async () => {
    const response = await GET(request(), context);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(response.headers.get("Cache-Control")).toBe("private, max-age=3600");
    expect(mocks.preview).toHaveBeenCalledWith("folder-1", "file-1", 400);
  });

  it("serves the larger version on request", async () => {
    await GET(request("?size=large"), context);
    expect(mocks.preview).toHaveBeenCalledWith("folder-1", "file-1", 1600);
  });

  it("requires a signed-in trip member", async () => {
    mocks.session.mockResolvedValueOnce(null);
    expect((await GET(request(), context)).status).toBe(401);
    mocks.member.mockResolvedValueOnce(null);
    expect((await GET(request(), context)).status).toBe(403);
    expect(mocks.preview).not.toHaveBeenCalled();
  });

  it("is not found when the trip has no folder, the photo is not in it, or Drive is off", async () => {
    mocks.member.mockResolvedValueOnce({ userId: "user-1", trip: { driveFolderId: null } });
    expect((await GET(request(), context)).status).toBe(404);
    mocks.preview.mockResolvedValueOnce(null);
    expect((await GET(request(), context)).status).toBe(404);
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", "");
    expect((await GET(request(), context)).status).toBe(404);
  });

  it("answers 502 when Drive fails or returns something other than an image", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.preview.mockRejectedValueOnce(new Error("Drive API request failed (HTTP 500)."));
    expect((await GET(request(), context)).status).toBe(502);
    mocks.preview.mockResolvedValueOnce(new Response("<html>", { headers: { "Content-Type": "text/html" } }));
    expect((await GET(request(), context)).status).toBe(502);
    error.mockRestore();
  });

  it("downloads the original file under its name", async () => {
    mocks.file.mockResolvedValueOnce({ body: new Uint8Array([255, 216]), mimeType: "image/jpeg", name: "Praia ção.jpg" });
    const response = await GET(request("?download=1"), context);

    expect(response.status).toBe(200);
    expect(mocks.file).toHaveBeenCalledWith("folder-1", "file-1");
    expect(mocks.preview).not.toHaveBeenCalled();
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(response.headers.get("Content-Disposition")).toBe(`attachment; filename="Praia __o.jpg"; filename*=UTF-8''Praia%20%C3%A7%C3%A3o.jpg`);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("does not download a file outside the folder, and reports Drive failures", async () => {
    mocks.file.mockResolvedValueOnce(null);
    expect((await GET(request("?download=1"), context)).status).toBe(404);
    mocks.file.mockRejectedValueOnce(new Error("Drive download request failed (HTTP 500)."));
    expect((await GET(request("?download=1"), context)).status).toBe(502);
  });
});
