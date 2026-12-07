import { createSign } from "node:crypto";

/**
 * Read-only access to Google Drive through the app's service account. The
 * owner of a trip's folder shares it with the service account as a viewer;
 * the service account never writes (it has no storage quota of its own).
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const DRIVE_URL = "https://www.googleapis.com/drive/v3";
const SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";
/** Drive file IDs: letters, digits, `-` and `_`. Also keeps IDs safe inside a Drive query. */
const DRIVE_ID = /^[A-Za-z0-9_-]{10,200}$/;

export const DRIVE_PAGE_SIZE = 30;
export const THUMBNAIL_SIZES = { thumb: 400, large: 1600 } as const;

export type DriveFolder = { id: string; name: string };
export type DrivePhoto = {
  id: string;
  name: string;
  caption: string | null;
  createdAt: Date;
  ownerName: string | null;
};

let cachedToken: { token: string; expiresAt: number } | null = null;

/** For tests: forget the cached access token. */
export function resetDriveTokenCache() {
  cachedToken = null;
}

export function serviceAccountEmail() {
  return process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? "";
}

export function isDriveId(value: string) {
  return DRIVE_ID.test(value);
}

/** The folder ID in a Drive folder link (or a bare ID), or null. */
export function parseDriveFolderId(input: string): string | null {
  const value = input.trim();
  if (isDriveId(value)) return value;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== "drive.google.com") return null;

  const id = url.pathname.match(/\/folders\/([^/]+)/)?.[1] ?? url.searchParams.get("id");
  return id && isDriveId(id) ? id : null;
}

/** An access token for the service account (JWT bearer grant), reused until near expiry. */
async function accessToken(now = Date.now()) {
  if (cachedToken && cachedToken.expiresAt - 60_000 > now) return cachedToken.token;

  const email = serviceAccountEmail();
  // Environment variables often hold the PEM key with escaped line breaks.
  const privateKey = (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY ?? "").replace(/\\n/g, "\n");
  if (!email || !privateKey) throw new Error("Google service account is not configured.");

  const issuedAt = Math.floor(now / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: issuedAt,
    exp: issuedAt + 3600,
  })}`;

  let signature: string;
  try {
    signature = createSign("RSA-SHA256").update(unsigned).sign(privateKey, "base64url");
  } catch {
    throw new Error("Google service account key is invalid.");
  }

  let response: Response;
  try {
    response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: `${unsigned}.${signature}`,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error("Google token request failed.");
  }
  if (!response.ok) throw new Error(`Google token request failed (HTTP ${response.status}).`);

  const body = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new Error("Google did not return an access token.");

  cachedToken = { token: body.access_token, expiresAt: now + (body.expires_in ?? 3600) * 1000 };
  return body.access_token;
}

async function driveGet(path: string, params: Record<string, string>) {
  const token = await accessToken();
  const query = new URLSearchParams({ supportsAllDrives: "true", ...params });
  try {
    return await fetch(`${DRIVE_URL}/${path}?${query}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    // Transport errors can include network details; keep the message generic.
    throw new Error("Drive API request failed.");
  }
}

function driveError(response: Response) {
  return new Error(`Drive API request failed (HTTP ${response.status}).`);
}

/** The folder, or null when it does not exist, is not a folder, or is not shared with the service account. */
export async function getDriveFolder(folderId: string): Promise<DriveFolder | null> {
  if (!isDriveId(folderId)) return null;
  const response = await driveGet(`files/${folderId}`, { fields: "id,name,mimeType,trashed" });
  if (response.status === 404) return null;
  if (!response.ok) throw driveError(response);

  const file = (await response.json()) as { id: string; name: string; mimeType: string; trashed?: boolean };
  return file.mimeType === FOLDER_MIME_TYPE && !file.trashed ? { id: file.id, name: file.name } : null;
}

/** One page of the images directly inside the folder, newest first. */
export async function listDrivePhotos(folderId: string, pageToken?: string) {
  if (!isDriveId(folderId)) throw new Error("Invalid Drive folder ID.");
  const response = await driveGet("files", {
    q: `'${folderId}' in parents and trashed = false and mimeType contains 'image/'`,
    fields: "nextPageToken,files(id,name,description,createdTime,owners(displayName))",
    orderBy: "createdTime desc",
    pageSize: String(DRIVE_PAGE_SIZE),
    includeItemsFromAllDrives: "true",
    ...(pageToken ? { pageToken } : {}),
  });
  if (!response.ok) throw driveError(response);

  const body = (await response.json()) as {
    nextPageToken?: string;
    files?: Array<{ id: string; name: string; description?: string; createdTime: string; owners?: Array<{ displayName?: string }> }>;
  };
  const photos: DrivePhoto[] = (body.files ?? []).map((file) => ({
    id: file.id,
    name: file.name,
    caption: file.description?.trim() || null,
    createdAt: new Date(file.createdTime),
    ownerName: file.owners?.[0]?.displayName ?? null,
  }));
  return { photos, nextPageToken: body.nextPageToken ?? null };
}

/**
 * The image Drive renders for a photo of the folder (Drive converts formats
 * such as HEIC), at most `size` pixels on its longest side. Null when the file
 * is not an image directly inside the folder or has no preview yet.
 */
export async function fetchDrivePhotoPreview(folderId: string, fileId: string, size: number) {
  if (!isDriveId(folderId) || !isDriveId(fileId)) return null;
  const response = await driveGet(`files/${fileId}`, { fields: "parents,mimeType,trashed,thumbnailLink" });
  if (response.status === 404) return null;
  if (!response.ok) throw driveError(response);

  const file = (await response.json()) as { parents?: string[]; mimeType?: string; trashed?: boolean; thumbnailLink?: string };
  // Only photos of this trip's folder, never another file the service account can read.
  if (!file.parents?.includes(folderId) || file.trashed || !file.mimeType?.startsWith("image/") || !file.thumbnailLink) {
    return null;
  }

  let link: URL;
  try {
    link = new URL(file.thumbnailLink);
  } catch {
    return null;
  }
  // The token below must only ever go to Google's image host.
  if (link.protocol !== "https:" || !link.hostname.endsWith(".googleusercontent.com")) return null;
  const sized = link.toString().replace(/=s\d+$/, `=s${size}`);

  let preview: Response;
  try {
    preview = await fetch(sized, {
      // Previews of files that are not public need an authenticated request.
      headers: { Authorization: `Bearer ${await accessToken()}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Drive preview request failed.");
  }
  if (preview.status === 404) return null;
  if (!preview.ok) throw new Error(`Drive preview request failed (HTTP ${preview.status}).`);
  return preview;
}

/**
 * The original file of a photo in the trip's folder, to download, with its
 * name and type; null when it is not an image of that folder.
 */
export async function fetchDrivePhotoFile(folderId: string, fileId: string) {
  if (!isDriveId(folderId) || !isDriveId(fileId)) return null;
  const response = await driveGet(`files/${fileId}`, { fields: "parents,mimeType,trashed,name" });
  if (response.status === 404) return null;
  if (!response.ok) throw driveError(response);

  const file = (await response.json()) as { parents?: string[]; mimeType?: string; trashed?: boolean; name?: string };
  // Only photos of this trip's folder, never another file the service account can read.
  if (!file.parents?.includes(folderId) || file.trashed || !file.mimeType?.startsWith("image/")) return null;

  let media: Response;
  try {
    media = await fetch(`${DRIVE_URL}/files/${fileId}?${new URLSearchParams({ alt: "media", supportsAllDrives: "true" })}`, {
      headers: { Authorization: `Bearer ${await accessToken()}` },
      cache: "no-store",
      // Originals can be large: more time than metadata calls.
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new Error("Drive download request failed.");
  }
  if (media.status === 404) return null;
  if (!media.ok) throw new Error(`Drive download request failed (HTTP ${media.status}).`);
  return { body: media.body, mimeType: file.mimeType, name: file.name || `foto-${fileId}` };
}

