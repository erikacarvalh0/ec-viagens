import Link from "next/link";
import { Suspense } from "react";

import { AuthForm } from "@/features/auth/AuthForm";
import { googleSignInEnabled } from "@/features/auth/google";

export default function LoginPage() {
  return (
    <main className="auth-page">
      <Suspense fallback={<p>Carregando...</p>}>
        <AuthForm googleEnabled={googleSignInEnabled()} />
      </Suspense>
      <p><Link href="/privacidade">Política de privacidade</Link></p>
    </main>
  );
}
