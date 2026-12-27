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
        <p>Valores, vencimentos e situação das cobranças são utilizados para administrar pagamentos. O CPF e os dados do cartão são informados diretamente ao Asaas, na página de pagamento, e não ficam armazenados na plataforma. Preferências de notificação e dados de contato, incluindo WhatsApp quando armazenado, permitem gerenciar comunicações. Os lembretes de pagamento por e-mail são opcionais. As administradoras da viagem também podem enviar um e-mail a quem ainda não informou o transporte.</p>
        <p>A plataforma usa apenas o cookie necessário para manter você conectada, sem cookies de publicidade ou de análise de uso.</p>
        <h2>Compartilhamento</h2>
        <p>As participantes da mesma viagem veem seu nome, e-mail e função. Seu WhatsApp e seus dados de deslocamento aparecem para as administradoras e, nas listas de carona, Uber e van, para quem elas interessam. Suas cobranças são visíveis para você e para as administradoras.</p>
        <p>O serviço utiliza Google para autenticação, Asaas para pagamentos, Resend para envio de e-mails, Vercel para hospedagem e Neon para banco de dados, com servidores nos Estados Unidos. As fotos ficam na pasta do Google Drive que o grupo compartilha ou, quando habilitado, em armazenamento privado S3.</p>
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
