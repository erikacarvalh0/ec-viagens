import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { InvitationShareLink } from "./InvitationShareLink";

const url = `https://viagens.example/invite/${"a".repeat(64)}`;

describe("InvitationShareLink", () => {
  const html = renderToStaticMarkup(createElement(InvitationShareLink, { url }));

  it("shows the whole link, labelled, with a copy button", () => {
    expect(html).toContain('<span class="copy-field__label">Link do convite</span>');
    expect(html).toContain(`<code class="copy-field__value">${url}</code>`);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Copiar link<\/button>/);
  });

  it("keeps WhatsApp as an optional share shortcut", () => {
    expect(html).toContain(`href="https://wa.me/?text=${encodeURIComponent(`Você foi convidada para uma viagem! ${url}`).replace(/'/g, "&#x27;")}"`);
    expect(html).toContain('rel="noopener noreferrer"');
  });
});
