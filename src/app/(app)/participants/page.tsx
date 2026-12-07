import { TripPicker } from "@/features/trips/TripPicker";
import { requireUserId } from "@/lib/session";

export default async function ParticipantsPickerPage() {
  return (
    <TripPicker
      userId={await requireUserId()}
      title="Cada viagem tem seu grupo."
      description="Escolha uma viagem para consultar participantes, funções e convites."
      page="members"
      action={(admin) => (admin ? "Gerenciar grupo" : "Ver grupo")}
      supporting={() => "Seu grupo, em um só lugar."}
      notice={{
        title: "Permissões por viagem",
        text: "Convites, papéis de administração e funções ficam disponíveis somente nas viagens que você administra.",
      }}
    />
  );
}
