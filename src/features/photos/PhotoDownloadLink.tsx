import { Download } from "lucide-react";

/** The download icon over a photo in the gallery; the route answers with the file as an attachment. */
export function PhotoDownloadLink({ href, caption }: { href: string; caption?: string | null }) {
  return (
    <a className="photo-card__download" href={href} download aria-label={caption ? `Baixar foto: ${caption}` : "Baixar foto"} title="Baixar foto">
      <Download aria-hidden="true" size={18} strokeWidth={1.8} />
    </a>
  );
}
