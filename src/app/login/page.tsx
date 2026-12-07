import { Suspense } from "react";

import { AuthForm } from "@/features/auth/AuthForm";
import { AuthLoading } from "@/features/auth/AuthLayout";
import { googleSignInEnabled } from "@/features/auth/google";

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <AuthForm googleEnabled={googleSignInEnabled()} />
    </Suspense>
  );
}
