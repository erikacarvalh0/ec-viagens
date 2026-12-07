import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ActionButton } from "./ActionButton";
import { Toast } from "@/design-system";

import { FormFeedback } from "./FormFeedback";
import { TOAST_MS } from "./Toaster";
import { SubmitButton } from "./SubmitButton";

describe("FormFeedback", () => {
  it("renders nothing in the page by default: results show as a toast", () => {
    expect(renderToStaticMarkup(createElement(FormFeedback, { error: "Falhou", success: "Salvo" }))).toBe("");
  });

  it("announces inline errors as alerts and successes as status", () => {
    expect(renderToStaticMarkup(createElement(FormFeedback, { inline: true, error: "Falhou", success: "Salvo" })))
      .toBe('<p role="alert">Falhou</p><p role="status">Salvo</p>');
  });

  it("uses small elements for compact inline messages", () => {
    expect(renderToStaticMarkup(createElement(FormFeedback, { inline: true, compact: true, error: "Falhou" })))
      .toBe('<small role="alert">Falhou</small>');
  });
});

describe("Toast", () => {
  it("looks like a Notice and announces errors at once", () => {
    expect(renderToStaticMarkup(createElement(Toast, { tone: "error" } as ComponentProps<typeof Toast>, "Falhou")))
      .toBe('<div class="ec-notice ec-notice--error ec-toast" role="alert"><div class="ec-notice__body">Falhou</div></div>');
    expect(renderToStaticMarkup(createElement(Toast, { tone: "success" } as ComponentProps<typeof Toast>, "Salvo"))).toContain('role="status"');
  });

  it("stays for 2 seconds", () => {
    expect(TOAST_MS).toBe(2000);
  });
});

describe("SubmitButton", () => {
  it("renders a design-system submit button with its idle label", () => {
    const html = renderToStaticMarkup(
      createElement(SubmitButton, { pendingLabel: "Salvando...", size: "sm" }, "Salvar"),
    );

    expect(html).toBe('<button type="submit" class="ec-button ec-button--primary ec-button--sm">Salvar</button>');
  });

  it("keeps an explicit disabled state", () => {
    const html = renderToStaticMarkup(createElement(SubmitButton, { disabled: true }, "Salvar"));

    expect(html).toContain("disabled");
  });
});

describe("ActionButton", () => {
  it("renders a ghost button without a message before running", () => {
    const html = renderToStaticMarkup(
      createElement(
        ActionButton,
        // children are passed as the third argument; the cast only satisfies the props type.
        { action: async () => ({}), pendingLabel: "Excluindo...", successMessage: "Foto excluída." } as ComponentProps<typeof ActionButton>,
        "Excluir foto",
      ),
    );

    expect(html).toBe('<div><button type="button" class="ec-button ec-button--ghost ec-button--md">Excluir foto</button></div>');
  });

  it("keeps the confirmation dialog closed until the button is used", () => {
    const html = renderToStaticMarkup(
      createElement(
        ActionButton,
        {
          action: async () => ({}), pendingLabel: "Excluindo...", successMessage: "Foto excluída.",
          confirm: { title: "Excluir esta foto?", description: "A foto é apagada.", label: "Excluir foto" },
        } as ComponentProps<typeof ActionButton>,
        "Excluir foto",
      ),
    );

    // The native <dialog> is in the page, closed, with nothing inside until it opens.
    expect(html).toContain('<dialog class="ec-dialog"');
    expect(html).not.toContain("Excluir esta foto?");
    expect(html).not.toContain(" open");
  });
});
