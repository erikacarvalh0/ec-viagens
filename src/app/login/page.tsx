import { Suspense } from "react";

import { AuthForm } from "@/features/auth/AuthForm";
import { googleSignInEnabled } from "@/features/auth/google";

export default function LoginPage() {
  return (
    <Suspense fallback={<p>Carregando...</p>}>
      <AuthForm googleEnabled={googleSignInEnabled()} />
    </Suspense>
  );
}
