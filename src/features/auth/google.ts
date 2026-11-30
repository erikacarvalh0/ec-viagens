/** Google sign-in is offered only when both OAuth credentials are configured. */
export function googleSignInEnabled(): boolean {
  return Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}

const loginErrors: Record<string, string> = {
  GoogleEmailInUse: "Já existe uma conta com este e-mail. Entre com sua senha e conecte o Google em Meu perfil.",
  GoogleUnverified: "O Google não confirmou este e-mail. Verifique sua conta Google e tente novamente.",
  GoogleFailed: "Não foi possível entrar com o Google. Tente novamente.",
};

/** Maps the `error` query parameter Auth.js or our callback adds to /login. */
export function loginErrorMessage(code: string | null): string {
  if (!code) return "";
  return loginErrors[code] ?? "Não foi possível concluir o login. Tente novamente.";
}

const profileMessages: Record<string, { text: string; ok: boolean }> = {
  linked: { text: "Conta Google conectada. Você já pode entrar com o Google.", ok: true },
  unlinked: { text: "Conta Google desconectada.", ok: true },
  "in-use": { text: "Esta conta Google já está conectada a outro usuário.", ok: false },
  failed: { text: "Não foi possível conectar a conta Google. Tente novamente.", ok: false },
};

export function googleProfileMessage(code: string | undefined) {
  return code ? profileMessages[code] ?? null : null;
}
