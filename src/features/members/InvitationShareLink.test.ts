import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { InvitationShareLink } from "./InvitationShareLink";

const url = `https://viagens.example/invite/${"a".repeat(64)}`;

describe("InvitationShareLink", () => {
  const html = renderToStaticMarkup(createElement(InvitationShareLink, { url }));

  it("shows the link in a labelled read-only field with a copy button", () => {
    expect(html).toMatch(/<label for="([^"]+)">Link do convite<\/label>/);
    const id = html.match(/<label for="([^"]+)"/)![1];
    expect(html).toContain(`id="${id}"`);
    expect(html).toMatch(/<input[^>]*readOnly=""[^>]*value="https:\/\/viagens\.example\/invite\/a{64}"/);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Copiar link<\/button>/);
  });

  it("keeps WhatsApp as an optional share shortcut", () => {
    expect(html).toContain(`href="https://wa.me/?text=${encodeURIComponent(`Você foi convidada para uma viagem! ${url}`).replace(/'/g, "&#x27;")}"`);
    expect(html).toContain('rel="noopener noreferrer"');
  });
});
