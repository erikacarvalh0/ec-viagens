import { afterEach, describe, expect, it, vi } from "vitest";
import { photosEnabled } from "./availability";

afterEach(() => vi.unstubAllEnvs());

describe("gallery availability", () => {
  it.each([undefined, "", "false", "TRUE"])("disables gallery for %s", (value) => {
    vi.stubEnv("PHOTOS_ENABLED", value);
    expect(photosEnabled()).toBe(false);
  });
  it("requires explicit opt-in", () => {
    vi.stubEnv("PHOTOS_ENABLED", "true");
    expect(photosEnabled()).toBe(true);
  });
});

describe("Drive gallery availability", () => {
  it("needs both service account variables", async () => {
    const { driveGalleryEnabled, galleryEnabled } = await import("./availability");
    vi.stubEnv("PHOTOS_ENABLED", "false");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "galeria@projeto.iam.gserviceaccount.com");
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", "");
    expect(driveGalleryEnabled()).toBe(false);
    expect(galleryEnabled()).toBe(false);
    vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", "key");
    expect(driveGalleryEnabled()).toBe(true);
    expect(galleryEnabled()).toBe(true);
  });
});
