import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Loader } from "./Loader";

describe("Loader", () => {
  it("announces loading with its label and hides the animation from screen readers", () => {
    const html = renderToStaticMarkup(createElement(Loader));
    expect(html).toContain('role="status"');
    expect(html).toContain("Carregando...");
    expect(html).toContain('class="ec-loader__art" aria-hidden="true"');
  });

  it("takes another label and class", () => {
    const html = renderToStaticMarkup(createElement(Loader, { label: "Abrindo a viagem...", className: "shell-loader" }));
    expect(html).toContain("Abrindo a viagem...");
    expect(html).toContain('class="ec-loader shell-loader"');
  });
});
