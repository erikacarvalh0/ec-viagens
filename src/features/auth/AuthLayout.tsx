import Link from "next/link";
import type { ReactNode } from "react";

import { BrandLogo } from "@/components/BrandLogo";
import { Loader } from "@/design-system";

/**
 * Login and invitation pages (layouts 26–30): the brand panel on the left,
 * one card on the right. Below 768px only the card shows.
 */
export function AuthLayout({ title, footnote, children }: {
  title: string;
  /** Small text under the card's action. */
  footnote?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="auth-page">
      <AuthHero />
      <main className="auth-main">
        <section className="auth-card" aria-labelledby="auth-title">
          <BrandLogo className="auth-brand" />
          <h1 id="auth-title">{title}</h1>
          {children}
          {footnote && <p className="auth-card__footnote">{footnote}</p>}
        </section>
        <p className="auth-page__footer">
          Ambiente privado · <Link href="/privacidade">Política de privacidade</Link>
        </p>
      </main>
    </div>
  );
}

function AuthHero() {
  return (
    <aside className="auth-hero">
      <BrandLogo variant="negative" className="auth-brand" />
      <p className="auth-hero__title">Menos preocupação.<br />Mais boas histórias.</p>
      <p className="auth-hero__text">Planeje, combine e viva a viagem com quem faz tudo valer a pena.</p>
      <p className="auth-hero__caption">VAMOS JUNTAS · SEU GRUPO, EM UM SÓ LUGAR</p>
    </aside>
  );
}

/** While a login or invitation page loads: the brand panel stays, the loader takes the card's place. */
export function AuthLoading() {
  return (
    <div className="auth-page">
      <AuthHero />
      <main className="auth-main">
        <Loader />
      </main>
    </div>
  );
}
