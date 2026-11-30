import { z } from "zod";

import { isValidCpf, normalizeCpf } from "./cpf";

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  city: z.string().trim().max(100),
  state: z.string().trim().max(80),
  whatsapp: z.string().trim().refine((value) => !value || /^\d{10,15}$/.test(value), {
    message: "Informe o WhatsApp com DDI e DDD, somente números.",
  }),
  /** Optional; stored as 11 digits. Required by Asaas before a charge can be issued. */
  cpf: z.string().transform(normalizeCpf).refine((value) => !value || isValidCpf(value), {
    message: "CPF inválido. Confira os 11 dígitos.",
  }),
});

export type ProfileDraft = z.input<typeof profileSchema>;

