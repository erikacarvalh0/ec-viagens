import { describe, expect, it } from "vitest";

import { transportReminderEmail, transportReminderMessage, whatsappChatUrl, whatsappShareUrl } from "./transport-reminder";

describe("transport reminder", () => {
  it("e-mails the asked text, with a link to the form", () => {
    const email = transportReminderEmail({ name: "Ana", tripName: "Encontrão 2027", url: "https://app.example/trips/encontrao/travel" });
    expect(email.subject).toBe("Falta o seu transporte: Encontrão 2027");
    expect(email.text).toContain("Olá! Você ainda não preencheu suas informações de transporte para a viagem Encontrão 2027. Não deixe para depois, preenche já para que todas possam se organizar!");
    expect(email.text).toContain("Preencha aqui: https://app.example/trips/encontrao/travel");
    expect(email.html).toContain('<a href="https://app.example/trips/encontrao/travel">Preencher meu transporte</a>');
  });

  it("escapes names in the HTML", () => {
    expect(transportReminderEmail({ name: "<b>", tripName: "A & B" }).html).not.toContain("<b>");
  });

  it("lists who is missing, one per line, in the WhatsApp message", () => {
    expect(transportReminderMessage(["Ana Lima", "Bia"])).toBe(
      "Oi! Vocês ainda não preencheram as informações de transporte para nossa viagem. Conseguem dar uma olhadinha?\n\n• Ana Lima\n• Bia",
    );
    expect(whatsappShareUrl("Oi!\n• Ana")).toBe("https://wa.me/?text=Oi!%0A%E2%80%A2%20Ana");
  });

  it("links to a saved WhatsApp number, or nothing", () => {
    expect(whatsappChatUrl("5511987654321")).toBe("https://wa.me/5511987654321");
    expect(whatsappChatUrl("55")).toBeNull();
    expect(whatsappChatUrl(null)).toBeNull();
  });
});
