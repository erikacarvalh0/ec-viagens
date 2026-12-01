import { describe, expect, it } from "vitest";

import { digitsOnly, submittedWhatsapp, whatsappWithDdd } from "./whatsapp";

describe("WhatsApp field helpers", () => {
  it("keeps only digits, up to 15", () => {
    expect(digitsOnly("+55 (11) 99999-9999")).toBe("5511999999999");
    expect(digitsOnly("1234567890123456789")).toBe("123456789012345");
  });

  it.each([
    ["", "5519"],
    ["5", "5519"],
    ["55", "5519"],
    ["5511", "5519"],
  ])("fills the city's DDD into %j", (current, expected) => {
    expect(whatsappWithDdd(current, "19")).toBe(expected);
  });

  it.each(["55119", "5511999999999", "11999999999", "351912345678"])(
    "keeps the number %j already typed",
    (current) => {
      expect(whatsappWithDdd(current, "19")).toBe(current);
    },
  );

  it("sends no number when only the prefix was filled in", () => {
    expect(submittedWhatsapp("55")).toBe("");
    expect(submittedWhatsapp("5511")).toBe("");
    expect(submittedWhatsapp("")).toBe("");
    expect(submittedWhatsapp("5511999999999")).toBe("5511999999999");
  });
});
