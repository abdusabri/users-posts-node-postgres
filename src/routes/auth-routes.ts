import { Router } from 'express';
import { z } from 'zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, validationMessages } from '../constants-types';
import { login } from '../controllers/auth-controller';
import { validateRequest } from '../middleware/validate-request';

const loginSchema = z.object({
    body: z.object({
        email: z.email(validationMessages.validEmailRequired).toLowerCase().trim(),
        password: z
            .string(validationMessages.passwordRequired)
            .min(PASSWORD_MIN_LENGTH, validationMessages.passwordMinLength(PASSWORD_MIN_LENGTH))
            .max(PASSWORD_MAX_LENGTH, validationMessages.passwordTooLong),
    }),
});

export const authRouter = Router();

authRouter.post('/login', validateRequest(loginSchema), login);
