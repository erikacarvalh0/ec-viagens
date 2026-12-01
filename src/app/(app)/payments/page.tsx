import { TripPicker } from "@/features/trips/TripPicker";
import { requireUserId } from "@/lib/session";

export default async function PaymentsPickerPage() {
  return (
    <TripPicker
      userId={await requireUserId()}
      title="As contas, no contexto certo."
      description="Escolha uma viagem para consultar suas cobranças ou administrar as do grupo."
      page="payments"
      action={(admin) => (admin ? "Gerenciar cobranças" : "Minhas cobranças")}
      supporting={(admin) => (admin ? "Planos, cobranças e relatório desta viagem." : "Acesso apenas às suas cobranças.")}
      notice={{
        title: "Seu acesso acompanha o seu papel",
        text: "Administradoras consultam as cobranças da viagem. Participantes e responsáveis consultam apenas as próprias.",
      }}
    />
  );
}
