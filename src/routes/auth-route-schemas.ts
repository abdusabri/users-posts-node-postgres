import { z } from 'zod';
import { emailSchema, passwordSchema } from './auth-schemas';

export const loginRequestBodySchema = z.object({
    email: emailSchema,
    password: passwordSchema,
});

export const loginSchema = z.object({
    body: loginRequestBodySchema,
});
