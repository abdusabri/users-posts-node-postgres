import type { NextFunction, Request, Response } from 'express';
import { createAuthToken } from '../auth/jwt';
import { DUMMY_PASSWORD_HASH, verifyPassword } from '../auth/password';
import { errorMessages } from '../constants-types';
import { UnauthorizedError } from '../errors/api-errors';
import { findUserByEmailWithPassword } from '../db/queries/user-queries';

export async function login(req: Request, res: Response, next: NextFunction) {
    try {
        const { email, password } = req.body;
        const user = await findUserByEmailWithPassword(email);

        if (!user) {
            await verifyPassword(password, DUMMY_PASSWORD_HASH);
            return next(new UnauthorizedError(errorMessages.invalidEmailOrPassword));
        }

        const isValidPassword = await verifyPassword(password, user.passwordHash);
        if (!isValidPassword) {
            return next(new UnauthorizedError(errorMessages.invalidEmailOrPassword));
        }

        const token = createAuthToken(user.id);
        return res.status(200).json({ token });
    } catch (error) {
        return next(error);
    }
}
