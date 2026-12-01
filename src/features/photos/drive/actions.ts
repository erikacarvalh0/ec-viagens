"use server";

import { revalidatePath } from "next/cache";

import { requireTripAdmin } from "@/features/members/permissions";
import type { ActionState } from "@/lib/action-state";
import { ExpectedError, logUnexpectedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

import { driveGalleryEnabled } from "../availability";
import { getDriveFolder, parseDriveFolderId, serviceAccountEmail } from "./google";

function revalidateGallery() {
  revalidatePath("/trips/[tripSlug]/photos", "page");
  revalidatePath("/trips/[tripSlug]/overview", "page");
}

async function adminCheck(tripId: string): Promise<ActionState | null> {
  try {
    await requireTripAdmin(tripId);
    return null;
  } catch (error) {
    if (!(error instanceof ExpectedError)) logUnexpectedError("photos.drive.adminCheck", error);
    return { error: "Apenas administradoras podem mudar a pasta da galeria." };
  }
}

/** Links the trip's gallery to a Drive folder already shared with the service account. */
export async function linkDriveFolder(
  tripId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!driveGalleryEnabled()) {
    return { error: "A integração com o Google Drive não está configurada." };
  }
  const folderId = parseDriveFolderId(String(formData.get("folder") ?? ""));
  if (!folderId) return { error: "Cole o link de uma pasta do Google Drive." };

  const denied = await adminCheck(tripId);
  if (denied) return denied;

  let folder;
  try {
    folder = await getDriveFolder(folderId);
  } catch (error) {
    logUnexpectedError("photos.drive.linkFolder", error);
    return { error: "Não foi possível consultar o Google Drive. Tente novamente em alguns minutos." };
  }
  if (!folder) {
    return {
      error: `Não encontrei essa pasta. Confira o link e se a pasta está compartilhada com ${serviceAccountEmail()} como Leitor.`,
    };
  }

  try {
    await prisma.trip.update({ where: { id: tripId }, data: { driveFolderId: folder.id } });
  } catch (error) {
    logUnexpectedError("photos.drive.linkFolder", error);
    return { error: "Não foi possível salvar a pasta. Tente novamente." };
  }
  revalidateGallery();
  return { error: "", success: true };
}

/** Stops showing the folder in the app. Nothing changes in Google Drive. */
export async function unlinkDriveFolder(tripId: string): Promise<ActionState> {
  const denied = await adminCheck(tripId);
  if (denied) return denied;

  try {
    await prisma.trip.update({ where: { id: tripId }, data: { driveFolderId: null } });
  } catch (error) {
    logUnexpectedError("photos.drive.unlinkFolder", error);
    return { error: "Não foi possível desvincular a pasta. Tente novamente." };
  }
  revalidateGallery();
  return { error: "", success: true };
}
