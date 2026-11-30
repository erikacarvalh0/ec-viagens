import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageHeader } from "./PageHeader";

describe("PageHeader", () => {
  it("renders the back link, eyebrow and title without a wrapper", () => {
    const html = renderToStaticMarkup(createElement(PageHeader, {
      backHref: "/dashboard", backLabel: "Voltar às viagens", eyebrow: "GALERIA", title: "Fotos de Lisboa",
    }));
    expect(html).toBe('<a href="/dashboard">← Voltar às viagens</a><p class="eyebrow">GALERIA</p><h1>Fotos de Lisboa</h1>');
  });
});
