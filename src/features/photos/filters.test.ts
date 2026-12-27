import { describe, expect, it } from "vitest";

import { buildPhotoFilter, photoGalleryHref, photoGalleryQuerySchema } from "./filters";

describe("trip photo gallery filters", () => {
  it("filters by a trip uploader and optional caption text", () => {
    expect(buildPhotoFilter("trip-1", { uploaderId: "user-1", search: "  Praia  " })).toEqual({
      tripId: "trip-1",
      uploadedById: "user-1",
      caption: { contains: "Praia", mode: "insensitive" },
    });
  });

  it("does not accept arbitrary or excessively long search text", () => {
    expect(photoGalleryQuerySchema.safeParse({ search: "a".repeat(101) }).success).toBe(false);
  });

  it("rejects invalid uploader identifiers", () => {
    expect(photoGalleryQuerySchema.safeParse({ uploaderId: "../other" }).success).toBe(false);
  });

  it("builds an unfiltered trip-scoped query", () => {
    expect(buildPhotoFilter("trip-1", {})).toEqual({ tripId: "trip-1" });
  });

  it("ignores blank caption searches", () => {
    expect(buildPhotoFilter("trip-1", { search: "  " })).toEqual({ tripId: "trip-1" });
  });
});

describe("photos with captions", () => {
  it("filters photos that have a caption", () => {
    expect(buildPhotoFilter("trip-1", { captioned: "yes" })).toEqual({ tripId: "trip-1", caption: { not: null } });
  });

  it("combines caption presence with text search", () => {
    expect(buildPhotoFilter("trip-1", { captioned: "yes", search: "Praia" })).toEqual({
      tripId: "trip-1",
      caption: { contains: "Praia", mode: "insensitive", not: null },
    });
  });

  it("preserves uploader scope", () => {
    expect(buildPhotoFilter("trip-1", { captioned: "yes", uploaderId: "user-1" })).toEqual({
      tripId: "trip-1",
      uploadedById: "user-1",
      caption: { not: null },
    });
  });

  it("preserves the caption filter when paging", () => {
    expect(photoGalleryHref("trip-1", { captioned: "yes" }, "abc")).toContain("captioned=yes");
  });

  it("rejects unexpected filter values", () => {
    expect(photoGalleryQuerySchema.safeParse({ captioned: "nope" }).success).toBe(false);
  });
});

describe("photos without captions", () => {
  it("selects only photos without captions", () => {
    expect(buildPhotoFilter("trip-1", { captioned: "no" })).toEqual({ tripId: "trip-1", caption: null });
  });

  it("accepts the query parameter and retains it in pagination links", () => {
    expect(photoGalleryQuerySchema.parse({ captioned: "no" }).captioned).toBe("no");
    expect(photoGalleryHref("trip-1", { captioned: "no" }, "cursor-1")).toContain("captioned=no");
  });

  it("does not remove trip scope or uploader filtering", () => {
    expect(buildPhotoFilter("trip-1", { captioned: "no", uploaderId: "user-1" })).toEqual({
      tripId: "trip-1",
      uploadedById: "user-1",
      caption: null,
    });
  });

  it("does not match caption text when only captionless photos are requested", () => {
    expect(buildPhotoFilter("trip-1", { captioned: "no", search: "beach" })).toEqual({ tripId: "trip-1", caption: null });
  });

  it("preserves uploader scope with contradictory filters", () => {
    expect(buildPhotoFilter("trip-1", { captioned: "no", search: "beach", uploaderId: "u1" })).toEqual({
      tripId: "trip-1",
      uploadedById: "u1",
      caption: null,
    });
  });
});
