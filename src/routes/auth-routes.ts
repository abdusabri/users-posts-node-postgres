import { Router } from 'express';
import { z } from 'zod';
import { login } from '../controllers/auth-controller';
import { validateRequest } from '../middleware/validate-request';
import { emailSchema, passwordSchema } from './auth-schemas';

export const loginRequestBodySchema = z.object({
    email: emailSchema,
    password: passwordSchema,
});

export const loginSchema = z.object({
    body: loginRequestBodySchema,
});

export const authRouter = Router();

authRouter.post('/login', validateRequest(loginSchema), login);
