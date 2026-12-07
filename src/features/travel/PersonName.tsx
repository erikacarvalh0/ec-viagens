import { MessageCircle } from "lucide-react";

/** A name in a transport list, with a link to the person's WhatsApp when there is one. */
export function PersonName({ name, whatsappUrl }: { name: string; whatsappUrl?: string | null }) {
  return (
    <span className="travel-list__name">
      {name}
      {whatsappUrl && (
        <a className="travel-list__whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${name}`}>
          <MessageCircle aria-hidden="true" size={16} strokeWidth={1.8} />
        </a>
      )}
    </span>
  );
}
