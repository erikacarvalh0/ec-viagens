import type { ReactNode } from "react";

/** A freshly generated invitation link plus a WhatsApp share shortcut. */
export function InvitationShareLink({
  url,
  children,
}: {
  url: string;
  children?: ReactNode;
}) {
  const whatsappText = `Você foi convidada para uma viagem! ${url}`;

  return (
    <div className="member-invitation__link">
      {children}
      <a href={url}>{url}</a>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
        rel="noopener noreferrer"
        target="_blank"
      >
        Compartilhar no WhatsApp
      </a>
    </div>
  );
}
