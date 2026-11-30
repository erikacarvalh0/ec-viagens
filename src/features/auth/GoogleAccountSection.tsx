import { googleProfileMessage } from "./google";
import { linkGoogleAccount, unlinkGoogleAccount } from "./google-actions";

type Props = {
  enabled: boolean;
  linked: boolean;
  hasPassword: boolean;
  status?: string;
};

export function GoogleAccountSection({ enabled, linked, hasPassword, status }: Props) {
  const message = googleProfileMessage(status);
  if (!enabled && !linked) return null;

  return (
    <section aria-labelledby="google-account-title" className="google-account">
      <h2 id="google-account-title">Login com Google</h2>
      {message && <p role={message.ok ? "status" : "alert"}>{message.text}</p>}
      {linked ? (
        hasPassword ? (
          <form action={unlinkGoogleAccount}>
            <p>Sua conta Google está conectada.</p>
            <button className="auth-google__button" type="submit">Desconectar Google</button>
          </form>
        ) : (
          <p>Você entra com o Google. Esta conta não tem senha, por isso o Google não pode ser desconectado.</p>
        )
      ) : (
        <form action={linkGoogleAccount}>
          <p>Conecte sua conta Google para entrar sem senha.</p>
          <button className="auth-google__button" type="submit">Conectar Google</button>
        </form>
      )}
    </section>
  );
}
