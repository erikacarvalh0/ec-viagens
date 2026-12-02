import type { Metadata } from "next";
import Link from "next/link";

import { Card } from "@/design-system";

export const metadata: Metadata = { title: "Política de privacidade | vamos juntas" };

export default function PrivacyPage() {
  return (
    <main className="members-page standalone-page">
      <h1>Política de privacidade</h1>
      <Card padding="lg">
        <p>Versão preliminar: os pontos indicados como pendentes precisam ser definidos antes da publicação definitiva.</p>
        <h2>Dados pessoais e finalidades</h2>
        <p>A plataforma vamos juntas utiliza nome e e-mail da conta Google para identificar participantes e permitir o acesso às viagens. Dados de viagens, responsabilidades, deslocamentos e fotos permitem organizar e compartilhar informações com as participantes autorizadas.</p>
        <p>Dados de cobrança, CPF quando solicitado e informações de pagamento são utilizados para administrar pagamentos. Preferências de notificação e dados de contato, incluindo WhatsApp quando armazenado, permitem gerenciar comunicações. Os lembretes por e-mail são opcionais; o envio por WhatsApp está pausado.</p>
        <h2>Compartilhamento</h2>
        <p>O serviço utiliza Google para autenticação, Asaas para pagamentos, Resend para lembretes por e-mail, Vercel para hospedagem, Neon para banco de dados e armazenamento privado S3 para fotos.</p>
        <h2>Base legal e retenção</h2>
        <p>Pendente: confirmar as bases legais por finalidade e os prazos de retenção, inclusive para registros financeiros e backups.</p>
        <h2>Seus direitos</h2>
        <p>Você pode solicitar acesso, cópia, correção ou exclusão dos seus dados, observadas as obrigações legais aplicáveis. Você pode alterar a autorização de lembretes nas configurações de notificações.</p>
        <p>Pendente: definir o canal de atendimento, o procedimento de solicitação e a identificação e contato da responsável pelo tratamento.</p>
      </Card>
      <p><Link href="/login">Ir para o login</Link></p>
    </main>
  );
}
