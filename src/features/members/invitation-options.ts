import { z } from "zod";
import { brazilDate } from "@/lib/dates";

export function defaultInvitationDate(now = new Date()): string {
  const date = new Date(brazilDate(now) + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + 7);
  return date.toISOString().slice(0, 10);
}

export function parseInvitationOptions(data: FormData, now = new Date()) {
  const schema = z.object({
    type: z.enum(["individual", "shared"]),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    limit: z.string(),
  });
  const parsed = schema.parse({
    type: data.get("type") ?? "individual",
    date: data.get("expiresAt") ?? defaultInvitationDate(now),
    limit: data.get("maxUses") ?? "",
  });
  const expiresAt = new Date(parsed.date + "T23:59:59.999-03:00");
  if (!Number.isFinite(expiresAt.getTime()) || brazilDate(expiresAt) !== parsed.date || expiresAt <= now) {
    throw new Error("Data de expiração inválida.");
  }
  const shared = parsed.type === "shared";
  const maxUses = shared && parsed.limit !== "" ? z.coerce.number().int().min(1).max(2147483647).parse(parsed.limit) : null;
  return { shared, maxUses, expiresAt };
}

/**
 * One message per field for the invitation form, as the person fills it
 * (`useBlurValidation`). The server still checks with `parseInvitationOptions`.
 */
export function invitationFieldErrors(data: FormData, now = new Date()): Record<string, string> {
  const errors: Record<string, string> = {};
  const date = String(data.get("expiresAt") ?? "");
  if (!date) {
    errors.expiresAt = "Informe a data de expiração.";
  } else {
    const instant = new Date(date + "T12:00:00Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(instant.getTime()) || instant.toISOString().slice(0, 10) !== date) {
      errors.expiresAt = "Informe uma data válida.";
    } else if (date < brazilDate(now)) {
      errors.expiresAt = "Escolha hoje ou uma data futura.";
    }
  }
  // Only a shared invitation with a limit sends `maxUses`.
  if (data.get("type") === "shared" && data.has("maxUses")) {
    const limit = String(data.get("maxUses") ?? "").trim();
    if (!/^\d+$/.test(limit) || Number(limit) < 1 || Number(limit) > 2147483647) {
      errors.maxUses = "Informe uma quantidade inteira, de pelo menos 1.";
    }
  }
  return errors;
}
