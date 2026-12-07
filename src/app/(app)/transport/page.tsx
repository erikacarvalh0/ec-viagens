import { TripPicker } from "@/features/trips/TripPicker";
import { requireUserId } from "@/lib/session";

export default async function TransportPickerPage() {
  return (
    <TripPicker
      userId={await requireUserId()}
      title="O caminho também faz parte."
      description="Escolha a viagem para informar seus deslocamentos e combinar com o grupo."
      page="travel/group"
      action={() => "Ver transporte"}
      supporting={() => "Combine os próximos passos com o grupo."}
      notice={{
        title: "Caronas, Uber ou van",
        text: "Aqui o grupo organiza as preferências de cada uma. A contratação de corridas e vans é feita fora da plataforma.",
      }}
    />
  );
}
