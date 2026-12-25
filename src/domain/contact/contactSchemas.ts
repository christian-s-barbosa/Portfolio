import { z } from 'zod';

export const contactInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe seu nome (mínimo de 2 caracteres).')
    .max(120, 'Nome deve ter no máximo 120 caracteres.')
    .refine((val) => !/[\r\n]/.test(val), 'Nome não pode conter quebras de linha.'),
  email: z
    .string()
    .trim()
    .max(254, 'E-mail deve ter no máximo 254 caracteres.')
    .pipe(z.email('Informe um endereço de e-mail válido.')),
  message: z
    .string()
    .trim()
    .min(10, 'Escreva uma mensagem com pelo menos 10 caracteres.')
    .max(4_000, 'Mensagem deve ter no máximo 4.000 caracteres.'),
  turnstileToken: z
    .string()
    .trim()
    .min(1, 'Confirme a verificação anti-spam antes de enviar.')
    .max(4_096, 'Token anti-spam inválido.'),
  // Campo honeypot invisível: não impor limite de tamanho que revelaria 422 ao bot em vez de 201 silencioso
  website: z.string().optional(),
});

export type ValidatedContactInput = z.infer<typeof contactInputSchema>;

export function isHoneypotTriggered(website: string | undefined): boolean {
  return website !== undefined && website.trim().length > 0;
}
