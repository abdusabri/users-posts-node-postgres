import { Router } from 'express';
import { login } from '../controllers/auth-controller';
import { validateRequest } from '../middleware/validate-request';
import { loginSchema } from './auth-route-schemas';

export { loginRequestBodySchema, loginSchema } from './auth-route-schemas';

export const authRouter = Router();

authRouter.post('/login', validateRequest(loginSchema), login);
