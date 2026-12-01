import { notFound } from "next/navigation";

import { galleryEnabled } from "@/features/photos/availability";
import { TripPicker } from "@/features/trips/TripPicker";
import { requireUserId } from "@/lib/session";

export default async function GalleryPickerPage() {
  if (!galleryEnabled()) notFound();
  return (
    <TripPicker
      userId={await requireUserId()}
      title="As memórias de cada viagem."
      description="Escolha uma viagem para ver e compartilhar as fotos."
      page="photos"
      action={() => "Abrir galeria"}
      supporting={() => "Fotos compartilhadas com o grupo."}
    />
  );
}
