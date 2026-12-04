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
