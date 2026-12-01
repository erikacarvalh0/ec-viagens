import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LocationFields } from "./LocationFields";

/** The city search's <input> tag. */
const cityInput = (html: string) => html.match(/<input[^>]*name="city"[^>]*>/)?.[0] ?? "";

const render = (initial: { state: string; city: string; whatsapp: string }, required = false) =>
  renderToStaticMarkup(createElement(LocationFields, { initial, required }));

describe("LocationFields", () => {
  it("asks for the state first and starts the WhatsApp with 55", () => {
    const html = render({ state: "", city: "", whatsapp: "" });

    expect(html).toContain('<option value="" selected="">Selecione o estado</option>');
    expect(html).toContain('<option value="SP">São Paulo</option>');
    const city = cityInput(html);
    expect(city).toContain('role="combobox"');
    expect(city).toContain('aria-expanded="false"');
    expect(city).toContain('placeholder="Escolha o estado primeiro"');
    expect(city).toContain('disabled=""');
    expect(html).toMatch(/<input[^>]*type="tel"[^>]*value="55"/);
    expect(html).toContain('<input type="hidden" name="whatsapp" value=""/>');
  });

  it("keeps the saved state, city and number selected while the cities load", () => {
    const html = render({ state: "SP", city: "Campinas", whatsapp: "5519999999999" }, true);

    expect(html).toContain('<option value="SP" selected="">São Paulo</option>');
    // Read-only, so still sent, until the state's cities arrive.
    const city = cityInput(html);
    expect(city).toContain('value="Campinas"');
    expect(city).toContain('required=""');
    expect(city).toContain('readOnly=""');
    expect(city).not.toContain("disabled");
    expect(html).toContain('role="listbox"');
    expect(html).not.toContain('role="option"');
    expect(html).toContain('<input type="hidden" name="whatsapp" value="5519999999999"/>');
  });
});
