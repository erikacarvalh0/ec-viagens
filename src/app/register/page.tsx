import { Suspense } from "react";

import { AuthForm } from "@/features/auth/AuthForm";
import { googleSignInEnabled } from "@/features/auth/google";

export default function RegisterPage() {
  return (
    <main className="auth-page">
      <Suspense fallback={<p>Carregando formulário...</p>}>
        <AuthForm googleEnabled={googleSignInEnabled()} mode="register" />
      </Suspense>
    </main>
  );
}
