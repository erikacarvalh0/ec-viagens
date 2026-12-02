import { z } from "zod";

import { issuesByField } from "@/lib/field-errors";

const optionalText = z.string().trim().max(160);
const period = z.enum(["MORNING", "AFTERNOON", "EVENING"]);
const optionalPeriod = z.union([period, z.literal("")]);

function validCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

const optionalTravelDate = z.string().refine(
  (value) => !value || validCalendarDate(value),
  "Informe uma data válida.",
);

const travelFields = z.object({
  city: optionalText,
  state: z.string().trim().max(2),
  whatsapp: z.string().trim().max(20).refine(
    (value) => !value || /^\d{10,13}$/.test(value.replace(/\D/g, "")),
    "Informe um WhatsApp com DDD.",
  ),
  outboundAt: optionalTravelDate,
  outboundPeriod: optionalPeriod,
  outboundOrigin: optionalText,
  returnAt: optionalTravelDate,
  returnPeriod: optionalPeriod,
  returnOrigin: optionalText,
  transportMode: optionalText,
  needsRide: z.boolean(),
  interestedVan: z.boolean(),
  shareUber: z.boolean(),
  offersRide: z.boolean(),
  rideOutbound: z.boolean(),
  rideReturn: z.boolean(),
});

type TravelFields = z.infer<typeof travelFields>;

/** What a participant must fill in, each with its own message. Admins may leave them blank. */
const requiredFields: Array<[keyof TravelFields, string]> = [
  ["state", "Escolha o estado."],
  ["city", "Escolha a cidade."],
  ["whatsapp", "Informe o WhatsApp com DDD."],
  ["outboundAt", "Informe a data de ida."],
  ["outboundPeriod", "Escolha o período de ida."],
  ["outboundOrigin", "Informe a origem da ida."],
  ["returnAt", "Informe a data de volta."],
  ["returnPeriod", "Escolha o período de volta."],
  ["returnOrigin", "Informe a origem da volta."],
  ["transportMode", "Escolha o meio de transporte."],
];

function checkTravel(value: TravelFields, context: z.RefinementCtx, requireAll: boolean) {
  if (requireAll) {
    for (const [field, message] of requiredFields) {
      if (!value[field]) context.addIssue({ code: "custom", path: [field], message });
    }
  }

  if (value.returnAt && value.outboundAt && (
    value.returnAt < value.outboundAt ||
    (value.returnAt === value.outboundAt && value.outboundPeriod && value.returnPeriod &&
      period.options.indexOf(value.returnPeriod) < period.options.indexOf(value.outboundPeriod))
  )) {
    context.addIssue({
      code: "custom",
      path: ["returnAt"],
      message: "A volta não pode ser anterior à ida.",
    });
  }

  if (value.offersRide && !value.rideOutbound && !value.rideReturn) {
    context.addIssue({
      code: "custom",
      // The form offers rides per leg, so only a request built by hand gets here.
      path: ["rideLegs"],
      message: "Escolha pelo menos um trecho para oferecer carona.",
    });
  }
}

export const travelDetailsSchema = travelFields.superRefine((value, context) => checkTravel(value, context, true));

export type TravelDetails = z.infer<typeof travelDetailsSchema>;

export const adminTravelDetailsSchema = travelFields.superRefine((value, context) => checkTravel(value, context, false));

const travelCheckboxes = [
  "needsRide",
  "interestedVan",
  "shareUber",
  "offersRide",
  "rideOutbound",
  "rideReturn",
] as const;

/** The form's values as the schemas take them: text fields, and checkboxes as booleans. */
export function travelValuesFromFormData(formData: FormData) {
  const values: Record<string, string | boolean> = Object.fromEntries(
    [
      "city", "state", "whatsapp", "outboundAt", "outboundPeriod",
      "outboundOrigin", "returnAt", "returnPeriod", "returnOrigin",
      "transportMode",
    ].map((key) => [key, String(formData.get(key) ?? "")]),
  );
  for (const key of travelCheckboxes) values[key] = formData.has(key);
  // The form offers a ride per leg; offering on either leg is offering a ride.
  values.offersRide = values.offersRide || values.rideOutbound || values.rideReturn;
  return values;
}

/** One message per field of the travel form, or none when it can be saved. */
export function travelFormErrors(formData: FormData, isAdmin: boolean) {
  const schema = isAdmin ? adminTravelDetailsSchema : travelDetailsSchema;
  return issuesByField(schema.safeParse(travelValuesFromFormData(formData)));
}

/** The ways to reach the trip offered in the form; anything else is typed under "Outros". */
export const TRANSPORT_MODES = ["Carro", "Ônibus", "Uber", "Van", "Não sei"] as const;
export const OTHER_TRANSPORT = "Outros";
