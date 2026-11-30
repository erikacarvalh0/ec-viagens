"use client";

import { useSearchParams } from "next/navigation";

import { Card } from "@/design-system";

import { loginErrorMessage } from "./google";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { authCallbackPath } from "./redirects";

export function AuthForm({ googleEnabled }: { googleEnabled: boolean }) {
  const searchParams = useSearchParams();
  const callbackUrl = authCallbackPath(searchParams.get("callbackUrl") ?? "");
  const error = loginErrorMessage(searchParams.get("error"));

  return (
    <Card className="auth-card" padding="lg">
      <p className="eyebrow">EC-VIAGENS</p>
      <h1>Bem-vinda ♡</h1>
      <p>Organize as próximas viagens com suas amigas.</p>

      {error && <p role="alert">{error}</p>}

      {googleEnabled ? (
        <>
          <GoogleSignInButton callbackUrl={callbackUrl} label="Entrar com Google" />
          <p>Na primeira vez, sua conta é criada automaticamente.</p>
        </>
      ) : (
        <p role="alert">O login está indisponível no momento. Tente novamente mais tarde.</p>
      )}
    </Card>
  );
}
