import type { Metadata } from "next";
import Link from "next/link";

import { Card } from "@/design-system";

export const metadata: Metadata = { title: "Política de privacidade | vamos juntas" };

export default function PrivacyPage() {
  return (
    <main className="members-page standalone-page">
      <h1>Política de privacidade</h1>
      <Card padding="lg">
        <p>Última atualização: 27 de dezembro de 2026. A plataforma é destinada a pessoas com 18 anos ou mais.</p>
        <h2>Dados pessoais e finalidades</h2>
        <p>A plataforma vamos juntas utiliza nome e e-mail da conta Google para identificar participantes e permitir o acesso às viagens. Dados de viagens, responsabilidades, deslocamentos e fotos permitem organizar e compartilhar informações com as participantes autorizadas.</p>
        <p>Valores, vencimentos e situação das cobranças são utilizados para administrar pagamentos. O CPF e os dados do cartão são informados diretamente ao Asaas, na página de pagamento, e não ficam armazenados na plataforma. Preferências de notificação e dados de contato, incluindo WhatsApp quando armazenado, permitem gerenciar comunicações. Os lembretes de pagamento por e-mail são opcionais. As administradoras da viagem também podem enviar um e-mail a quem ainda não informou o transporte.</p>
        <p>A plataforma usa apenas o cookie necessário para manter você conectada, sem cookies de publicidade ou de análise de uso.</p>
        <h2>Compartilhamento</h2>
        <p>As participantes da mesma viagem veem seu nome, e-mail e função. Seu WhatsApp e seus dados de deslocamento aparecem para as administradoras e, nas listas de carona, Uber e van, para quem elas interessam. Suas cobranças são visíveis para você e para as administradoras.</p>
        <p>O serviço utiliza Google para autenticação, Asaas para pagamentos, Resend para envio de e-mails, Vercel para hospedagem e Neon para banco de dados, com servidores nos Estados Unidos. As fotos ficam na pasta do Google Drive que o grupo compartilha ou, quando habilitado, em armazenamento privado S3.</p>
        <h2>Base legal e retenção</h2>
        <p>Tratamos seus dados para prestar o serviço que você pediu (conta, viagens, deslocamentos e pagamentos), com o seu consentimento (lembretes de pagamento) e por legítimo interesse (fotos do grupo, avisos sobre a viagem e segurança da plataforma).</p>
        <p>Os prazos de retenção são:</p>
        <ul>
          <li>Conta e contatos: até você pedir a exclusão.</li>
          <li>Cobranças e registros de pagamento: 5 anos após o último pagamento.</li>
          <li>Dados de deslocamento: 12 meses após o fim da viagem.</li>
          <li>Lembretes e convites encerrados: 12 meses.</li>
          <li>Fotos: até que sejam removidas por quem enviou, por uma administradora ou a pedido de quem aparece nelas.</li>
        </ul>
        <p>Dados excluídos podem permanecer por um período limitado em cópias de segurança. Quando há cobranças a conservar, a conta excluída é desvinculada do seu nome e dos seus contatos. O Asaas mantém os registros de pagamento conforme as próprias obrigações.</p>
        <h2>Seus direitos</h2>
        <p>Você pode solicitar acesso, cópia, correção ou exclusão dos seus dados, observadas as obrigações legais aplicáveis. Você pode alterar a autorização de lembretes nas configurações de notificações.</p>
        <p>Para fazer um pedido, inclusive a remoção de uma foto em que você aparece, escreva para <a className="ec-link" href="mailto:hello@erikacarvalho.dev">hello@erikacarvalho.dev</a>, de preferência pelo e-mail da sua conta. Esse é o contato da responsável pela plataforma. A resposta completa é enviada em até 15 dias. Você também pode recorrer à Autoridade Nacional de Proteção de Dados (ANPD).</p>
      </Card>
      <p><Link href="/login">Ir para o login</Link></p>
    </main>
  );
}
