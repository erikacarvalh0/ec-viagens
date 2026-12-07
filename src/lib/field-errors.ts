import type { ZodError } from "zod";

/** The first message for each field (the issue path's first key) of a failed parse. */
export function issuesByField(result: { success: true } | { success: false; error: ZodError }) {
  const errors: Record<string, string> = {};
  if (result.success) return errors;
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? "");
    if (field && !(field in errors)) errors[field] = issue.message;
  }
  return errors;
}
