import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { tripThemeData } from "./theme-persistence";
import { generateTripPalette, TRIP_THEME_VERSION } from "./theme";

describe("trip theme persistence", () => {
  it("stores the normalized color, palette and version", () => {
    expect(tripThemeData("#187f72")).toEqual({
      themeColor: "#187F72",
      themePalette: generateTripPalette("#187F72"),
      themeVersion: TRIP_THEME_VERSION,
    });
  });
  it("preserves an unchanged or omitted theme", () => {
    expect(tripThemeData("#187f72", "#187F72")).toEqual({});
    expect(tripThemeData(undefined, "#187F72")).toEqual({});
  });
  it("clears all theme columns when restoring defaults", () => {
    expect(tripThemeData("", "#187F72")).toEqual({
      themeColor: null, themePalette: Prisma.DbNull, themeVersion: null,
    });
  });
});
