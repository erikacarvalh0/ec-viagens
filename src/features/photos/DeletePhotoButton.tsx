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
      confirm={{ title: "Excluir esta foto?", description: "A foto é apagada permanentemente da galeria.", label: "Excluir foto" }}
      pendingLabel="Excluindo..."
      successMessage="Foto excluída."
    >
      Excluir foto
    </ActionButton>
  );
}
