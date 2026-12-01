import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({ linkDriveFolder: vi.fn(), unlinkDriveFolder: vi.fn() }));

import { DriveFolderForm } from "./DriveFolderForm";

const email = "galeria-drive@ec-viagens-drive.iam.gserviceaccount.com";
const render = (linked: boolean) =>
  renderToStaticMarkup(createElement(DriveFolderForm, { tripId: "trip-1", linked, serviceAccountEmail: email }));

describe("DriveFolderForm", () => {
  it("shows the app's e-mail ready to copy, with the steps to share the folder", () => {
    const html = render(false);

    expect(html).toContain('<span class="copy-field__label">E-mail do app no Google</span>');
    expect(html).toContain(`<code class="copy-field__value">${email}</code>`);
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Copiar e-mail<\/button>/);
    expect(html).toContain("<strong>Compartilhar</strong>");
    expect(html).toContain("<strong>Leitor</strong>");
    expect(html).toContain("<strong>Notificar pessoas</strong>");
    expect(html).toContain('name="folder"');
  });

  it("only offers to unlink a linked folder", () => {
    const html = render(true);

    expect(html).toContain("Desvincular pasta do Drive");
    expect(html).not.toContain(email);
  });
});
