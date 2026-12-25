import { z } from 'zod';
import { MIN_ADMIN_PASSWORD_LENGTH } from '@/domain/auth/authTypes';

const normalizedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'E-mail inválido.')
  .pipe(z.email('Informe um endereço de e-mail válido.'));

export const loginInputSchema = z.object({
  email: normalizedEmailSchema,
  password: z
    .string()
    .min(1, 'Senha é obrigatória.')
    .max(256, 'Senha excede o limite permitido.'),
});

export const recoveryRequestSchema = z.object({
  email: normalizedEmailSchema,
});

export const recoveryConfirmSchema = z.object({
  rawToken: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-f0-9]{64}$/, 'Token de recuperação inválido.'),
  newPassword: z
    .string()
    .min(
      MIN_ADMIN_PASSWORD_LENGTH,
      `A nova senha deve ter no mínimo ${MIN_ADMIN_PASSWORD_LENGTH} caracteres.`,
    )
    .max(256, 'A nova senha excede o limite permitido.')
    .refine(
      (pwd) => pwd.trim().length > 0,
      'A nova senha não pode conter apenas espaços em branco.',
    ),
});

export type LoginInput = z.infer<typeof loginInputSchema>;
export type RecoveryRequestInput = z.infer<typeof recoveryRequestSchema>;
export type RecoveryConfirmInput = z.infer<typeof recoveryConfirmSchema>;
