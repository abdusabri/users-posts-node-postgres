import { Router } from 'express';
import { z } from 'zod';
import { login } from '../controllers/auth-controller';
import { validateRequest } from '../middleware/validate-request';
import { emailSchema, passwordSchema } from './auth-schemas';

const loginSchema = z.object({
    body: z.object({
        email: emailSchema,
        password: passwordSchema,
    }),
});

export const authRouter = Router();

authRouter.post('/login', validateRequest(loginSchema), login);
