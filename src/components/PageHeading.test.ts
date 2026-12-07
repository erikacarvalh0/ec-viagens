import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PageHeading } from "./PageHeading";

describe("PageHeading", () => {
  it("renders the title with its description and action", () => {
    const html = renderToStaticMarkup(createElement(PageHeading, {
      title: "Contas organizadas", description: "Encontrão · Planos", action: createElement("button", null, "Nova"),
    }));
    expect(html).toBe('<header class="page-heading"><div><h1>Contas organizadas</h1><p>Encontrão · Planos</p></div><div class="page-heading__action"><button>Nova</button></div></header>');
  });

  it("leaves out what is not given", () => {
    expect(renderToStaticMarkup(createElement(PageHeading, { title: "Meu perfil" })))
      .toBe('<header class="page-heading"><div><h1>Meu perfil</h1></div></header>');
  });
});
