import type { NextFunction, Request, Response } from 'express';
import { createAuthToken } from '../auth/jwt';
import { verifyPassword } from '../auth/password';
import { UnauthorizedError } from '../errors/api-errors';
import { findUserByEmailWithPassword } from '../db/queries/user-queries';

export async function login(req: Request, res: Response, next: NextFunction) {
    try {
        const { email, password } = req.body;
        const user = await findUserByEmailWithPassword(email);

        if (!user) {
            return next(new UnauthorizedError('Invalid email or password'));
        }

        const isValidPassword = await verifyPassword(password, user.passwordHash);
        if (!isValidPassword) {
            return next(new UnauthorizedError('Invalid email or password'));
        }

        const token = createAuthToken(user.id);
        return res.status(200).json({ token });
    } catch (error) {
        return next(error);
    }
}
