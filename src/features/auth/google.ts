/** Google sign-in is offered only when both OAuth credentials are configured. */
export function googleSignInEnabled(): boolean {
  return Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}

const loginErrors: Record<string, string> = {
  GoogleEmailInUse: "Já existe uma conta com este e-mail que não está ligada a uma conta Google. Fale com a organizadora da viagem.",
  GoogleUnverified: "O Google não confirmou este e-mail. Verifique sua conta Google e tente novamente.",
  GoogleFailed: "Não foi possível entrar com o Google. Tente novamente.",
};

/** Maps the `error` query parameter Auth.js or our callback adds to /login. */
export function loginErrorMessage(code: string | null): string {
  if (!code) return "";
  return loginErrors[code] ?? "Não foi possível concluir o login. Tente novamente.";
}
