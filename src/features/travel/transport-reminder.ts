/** The e-mail sent to each person who has not informed their transport yet. */
export function transportReminderEmail({ name, tripName, url }: { name: string; tripName: string; url?: string }) {
  const subject = `Falta o seu transporte: ${tripName}`;
  const body = `Olá! Você ainda não preencheu suas informações de transporte para a viagem ${tripName}. Não deixe para depois, preenche já para que todas possam se organizar!`;
  const escape = (value: string) => value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
  const greeting = name ? `Oi, ${name}!` : "";

  const text = [greeting, body, ...(url ? [`Preencha aqui: ${url}`] : [])].filter(Boolean).join("\n\n");
  const html = [
    ...(greeting ? [`<p>${escape(greeting)}</p>`] : []),
    `<p>${escape(body)}</p>`,
    ...(url ? [`<p><a href="${escape(url)}">Preencher meu transporte</a></p>`] : []),
  ].join("\n");

  return { subject, text, html };
}

/** The WhatsApp message for the group, listing who is missing, one per line. */
export function transportReminderMessage(names: string[]): string {
  return [
    "Oi! Vocês ainda não preencheram as informações de transporte para nossa viagem. Conseguem dar uma olhadinha?",
    "",
    ...names.map((name) => `• ${name}`),
  ].join("\n");
}

/** A WhatsApp link that opens the message, for the sender to choose the chat. */
export function whatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/** A WhatsApp chat with a number saved in the profile (digits with DDI), or null. */
export function whatsappChatUrl(number: string | null | undefined): string | null {
  const digits = (number ?? "").replace(/\D/g, "");
  // DDI + DDD + number: at least 10 digits.
  return digits.length >= 10 ? `https://wa.me/${digits}` : null;
}
