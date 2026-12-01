/** The gallery stored in the app's private S3 bucket. */
export function photosEnabled(): boolean {
  return process.env.PHOTOS_ENABLED === "true";
}

/** Galleries read from a Google Drive folder, through the app's service account. */
export function driveGalleryEnabled(): boolean {
  return Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY);
}

/** Whether trips show a gallery at all. */
export function galleryEnabled(): boolean {
  return photosEnabled() || driveGalleryEnabled();
}
