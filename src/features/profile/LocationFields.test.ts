import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LocationFields } from "./LocationFields";

const render = (initial: { state: string; city: string; whatsapp: string }, required = false) =>
  renderToStaticMarkup(createElement(LocationFields, { initial, required }));

describe("LocationFields", () => {
  it("asks for the state first and starts the WhatsApp with 55", () => {
    const html = render({ state: "", city: "", whatsapp: "" });

    expect(html).toContain('<option value="" selected="">Selecione o estado</option>');
    expect(html).toContain('<option value="SP">São Paulo</option>');
    expect(html).toMatch(/<select[^>]*name="city"[^>]*disabled=""/);
    expect(html).toContain("Escolha o estado primeiro");
    expect(html).toMatch(/<input[^>]*type="tel"[^>]*value="55"/);
    expect(html).toContain('<input type="hidden" name="whatsapp" value=""/>');
  });

  it("keeps the saved state, city and number selected while the cities load", () => {
    const html = render({ state: "SP", city: "Campinas", whatsapp: "5519999999999" }, true);

    expect(html).toContain('<option value="SP" selected="">São Paulo</option>');
    expect(html).toContain('<option value="Campinas" selected="">Campinas</option>');
    expect(html).toMatch(/<select[^>]*name="city"[^>]*required=""/);
    expect(html).toContain('<input type="hidden" name="whatsapp" value="5519999999999"/>');
  });
});
