import { Router } from 'express';
import { z } from 'zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../constants-types/auth';
import { login } from '../controllers/auth-controller';
import { validateRequest } from '../middleware/validate-request';

const loginSchema = z.object({
    body: z.object({
        email: z.email('Valid email is required').toLowerCase().trim(),
        password: z
            .string('Password is required')
            .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
            .max(PASSWORD_MAX_LENGTH, 'Password is too long'),
    }),
});

export const authRouter = Router();

authRouter.post('/login', validateRequest(loginSchema), login);
