/**
 * A Content-Disposition that downloads a file under its name: an ASCII
 * fallback for old clients, and the full UTF-8 name (RFC 6266).
 */
export function attachmentDisposition(name: string) {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_") || "foto";
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
