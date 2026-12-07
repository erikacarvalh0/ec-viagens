# Google Drive photo gallery

A trip's gallery can show a Google Drive folder the group already uses. An
admin links the folder on the trip's photos page; from then on the gallery
lists the images in that folder, and only trip members can see them in the
app. People keep adding photos through Drive.

Adding photos through the app is the next step (see "Next steps"). Until
then, the gallery links to the folder for uploads.

## How it works

The app reads Drive with a **service account** (a Google Cloud identity for
the app). The folder owner shares the folder with the service account's e-mail
as a **viewer**. The service account only reads: it has no storage quota, so it
could not upload to a personal Drive anyway.

- `src/features/photos/drive/google.ts` gets an access token for the service
  account (signed JWT, `drive.readonly`) and calls the Drive API with `fetch`.
  There is no Google SDK dependency.
- The photos page lists the images directly inside the folder (not in
  subfolders), newest first, 30 per page. The caption is the file's
  description in Drive.
- `GET /api/trips/<tripId>/drive-photos/<fileId>` serves the image Drive
  renders for a photo (`?size=large` for 1600 px, otherwise 400 px). Drive
  converts formats such as HEIC, which the app could not decode. The route
  checks trip membership and that the file is inside the trip's folder, so a
  member cannot read other files the service account can see. The token is
  only sent to `*.googleusercontent.com`.
- The download icon on each photo (`?download=1` on the same route) streams
  the original file from Drive (`alt=media`) with its name and type, as an
  attachment, after the same membership and folder checks. The S3 gallery
  shows the same icon over its photos.
- "Abrir no Drive" opens the file in Drive, for people the folder is shared
  with.
- `Trip.driveFolderId` holds the linked folder. When it is set and the service
  account is configured, the Drive gallery replaces the S3 gallery
  (`PHOTOS_ENABLED`) for that trip. Unlinking only clears the field; nothing
  changes in Drive.
- Without a linked folder and without the S3 gallery, the page shows layout
  33's empty state ("A galeria ainda não tem uma pasta.") with the folder form
  for admins, and a note that the photos stay in Drive, visible only to the
  trip's members.

Only scopes that need no Google security assessment are used: `drive.readonly`
for a service account goes through no OAuth consent, and uploads will use
`drive.file`.

## Setup

1. Pick a Google Cloud project for the service account and enable the
   **Google Drive API** in it (APIs & Services → Library). It does not need to
   be the project of the app's Google sign-in: Drive only checks the e-mail the
   folder is shared with. Projects in an organization often block service
   account keys (`iam.disableServiceAccountKeyCreation`, enforced by default
   in new organizations); a separate project with no organization avoids that.
   The Drive API needs no billing account.
2. Create a service account (IAM & Admin → Service accounts). It needs no
   project roles. Under Keys, add a JSON key.
3. Set the environment variables from the JSON key:

   | Variable | Value |
   | --- | --- |
   | `GOOGLE_SERVICE_ACCOUNT_EMAIL` | `client_email` |
   | `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | `private_key`, with the line breaks as `\n` or as real line breaks |

   The gallery uses Drive only when both are set. Keep the key in the
   deployment's secret settings and delete the JSON file afterwards.
4. On the trip's photos page, the admin follows the instructions: share the
   folder with the service account's e-mail as a viewer and paste the folder
   link. The app checks that it can read the folder before saving it.

## Next steps

Verified with a test on 2026-12-01, using only the `drive.file` scope on the
folder owner's account:

| Step | Result |
| --- | --- |
| Read the folder's metadata | 404: the app cannot see the folder |
| List the folder | 0 files: the photo added through Drive is invisible |
| Upload an image with `parents: [folderId]` and a description | Works, without picking the folder in Google Picker |
| List again | Only the uploaded file |
| Delete the uploaded file | Works |

So **reading needs the service account**, and **uploads through the app can
use `drive.file`** with each participant's own Google account. The plan for
uploads:

- Get a short-lived `drive.file` token in the browser (Google Identity
  Services) and upload straight to the folder with a resumable upload. Files
  belong to the person who sent them, and Vercel's request size limit does not
  apply.
- Enable the Drive API in the sign-in project too: uploads use each person's
  own token from that project's OAuth client.
- Add the staging and production origins to the OAuth client's authorized
  JavaScript origins, and publish the OAuth app ("In production"). In testing
  mode only test users get in, and their grants expire after 7 days.
- Show a clear message when the person cannot edit the folder in Drive.
- Still to confirm: an upload by a participant who is not the folder owner
  but can edit it (the test was run by the owner).
