import { describe, expect, it } from "vitest";

import { adminTravelDetailsSchema, travelDetailsSchema, travelFormErrors, travelValuesFromFormData } from "./schema";

const valid = {
  city: "São Paulo",
  state: "SP",
  whatsapp: "11999999999",
  outboundAt: "2027-01-10",
  outboundPeriod: "MORNING",
  outboundOrigin: "São Paulo",
  returnAt: "2027-01-15",
  returnPeriod: "AFTERNOON",
  returnOrigin: "Ibiúna",
  transportMode: "Carro",
  needsRide: false,
  interestedVan: false,
  shareUber: false,
  offersRide: false,
  rideOutbound: false,
  rideReturn: false,
};

/** The form's data: text fields as they are, checked boxes as "on". */
function formOf(values: Record<string, string | boolean>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === true) form.set(key, "on");
    else if (value !== false) form.set(key, value);
  }
  return form;
}

describe("travel details validation", () => {
  describe.each([
    ["member", travelDetailsSchema],
    ["admin", adminTravelDetailsSchema],
  ] as const)("%s WhatsApp validation", (_, schema) => {
    it.each(["invalid", "123456789", "12345678901234"])(
      "rejects malformed number %s",
      (whatsapp) => {
        const result = schema.safeParse({ ...valid, whatsapp });

        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error.issues).toContainEqual(expect.objectContaining({
            path: ["whatsapp"],
            message: "Informe um WhatsApp com DDD.",
          }));
        }
      },
    );

    it.each(["1133334444", "11999999999", "+55 (11) 99999-9999"])(
      "accepts number %s",
      (whatsapp) => {
        expect(schema.safeParse({ ...valid, whatsapp }).success).toBe(true);
      },
    );
  });

  it.each(["", "   "])("keeps blank WhatsApp optional only for admins: %j", (whatsapp) => {
    expect(adminTravelDetailsSchema.safeParse({ ...valid, whatsapp }).success).toBe(true);
    expect(travelDetailsSchema.safeParse({ ...valid, whatsapp }).success).toBe(false);
  });

  it("accepts a complete travel profile", () => {
    expect(travelDetailsSchema.safeParse(valid).success).toBe(true);
  });

  it("names each missing field for regular members", () => {
    const blank = Object.fromEntries(Object.keys(valid).map((key) => [key, typeof valid[key as keyof typeof valid] === "boolean" ? false : ""]));
    expect(travelFormErrors(formOf(blank), false)).toEqual({
      state: "Escolha o estado.",
      city: "Escolha a cidade.",
      whatsapp: "Informe o WhatsApp com DDD.",
      outboundAt: "Informe a data de ida.",
      outboundPeriod: "Escolha o período de ida.",
      outboundOrigin: "Informe a origem da ida.",
      returnAt: "Informe a data de volta.",
      returnPeriod: "Escolha o período de volta.",
      returnOrigin: "Informe a origem da volta.",
      transportMode: "Escolha o meio de transporte.",
    });
    expect(travelFormErrors(formOf(blank), true)).toEqual({});
  });

  it("reads the form's checkboxes and reports a ride offer with no leg", () => {
    expect(travelFormErrors(formOf({ ...valid, offersRide: true }), false)).toEqual({
      rideLegs: "Escolha pelo menos um trecho para oferecer carona.",
    });
    expect(travelFormErrors(formOf({ ...valid, offersRide: true, rideReturn: true }), false)).toEqual({});
  });

  it("rejects an invalid return date", () => {
    expect(
      travelDetailsSchema.safeParse({
        ...valid,
        returnAt: "2027-01-09",
      }).success,
    ).toBe(false);
  });

  it("reads a ride offered on either leg as a ride offer", () => {
    expect(travelValuesFromFormData(formOf({ ...valid, rideReturn: true }))).toMatchObject({ offersRide: true, rideOutbound: false, rideReturn: true });
    expect(travelValuesFromFormData(formOf(valid))).toMatchObject({ offersRide: false });
  });

  it("keeps ride and van interests independent", () => {
    const result = travelDetailsSchema.parse({
      ...valid,
      needsRide: true,
      interestedVan: true,
      shareUber: true,
      offersRide: true,
      rideOutbound: true,
      rideReturn: false,
    });

    expect(result.needsRide).toBe(true);
    expect(result.interestedVan).toBe(true);
    expect(result.shareUber).toBe(true);
    expect(result.offersRide).toBe(true);
    expect(result.rideOutbound).toBe(true);
  });

  it("requires a direction when offering rides", () => {
    expect(
      travelDetailsSchema.safeParse({
        ...valid,
        offersRide: true,
      }).success,
    ).toBe(false);
  });

  it("allows admins to leave travel details empty", () => {
    expect(
      adminTravelDetailsSchema.safeParse({
        ...valid,
        city: "",
        state: "",
        whatsapp: "",
        outboundAt: "",
        returnAt: "",
      }).success,
    ).toBe(true);
  });
});
