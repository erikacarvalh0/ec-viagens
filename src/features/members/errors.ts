import { ExpectedError } from "@/lib/errors";

/** Archived trips keep their members but accept no new ones. */
export class ArchivedTripError extends ExpectedError {
  override name = "ArchivedTripError";
}
