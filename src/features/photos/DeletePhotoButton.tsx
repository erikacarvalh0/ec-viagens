"use client";

import { ActionButton } from "@/components/ActionButton";

import { deleteTripPhoto } from "./deletion";

export function DeletePhotoButton({
  tripId,
  photoId,
}: {
  tripId: string;
  photoId: string;
}) {
  return (
    <ActionButton
      action={() => deleteTripPhoto(tripId, photoId)}
      confirmMessage="Excluir esta foto permanentemente?"
      pendingLabel="Excluindo..."
      successMessage="Foto excluída."
    >
      Excluir foto
    </ActionButton>
  );
}
