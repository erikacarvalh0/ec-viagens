"use client";

import { useSearchParams } from "next/navigation";

import { AuthLayout } from "./AuthLayout";
import { loginErrorMessage } from "./google";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { authCallbackPath } from "./redirects";

export function AuthForm({ googleEnabled }: { googleEnabled: boolean }) {
  const searchParams = useSearchParams();
  const callbackUrl = authCallbackPath(searchParams.get("callbackUrl") ?? "");
  const error = loginErrorMessage(searchParams.get("error"));

  return (
    <AuthLayout
      title="Bem-vinda à sua próxima viagem."
      footnote={googleEnabled ? "Na primeira vez, sua conta é criada automaticamente." : undefined}
    >
      <p>Menos preocupação com a organização. Mais tempo para viver a viagem.</p>
      {error && <p className="auth-card__alert" role="alert">{error}</p>}
      {googleEnabled
        ? <GoogleSignInButton callbackUrl={callbackUrl} label="Continuar com Google" />
        : <p className="auth-card__alert" role="alert">O login está indisponível no momento. Tente novamente mais tarde.</p>}
    </AuthLayout>
  );
}
