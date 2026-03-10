import type { NextFunction, Request, Response } from 'express';
import { setAuthenticatedUserId } from '../auth/authenticated-request';
import { verifyAuthToken } from '../auth/jwt';
import { UnauthorizedError } from '../errors/api-errors';

export function authenticateRequest(req: Request, res: Response, next: NextFunction) {
    try {
        const authorizationHeader = req.headers.authorization;
        if (!authorizationHeader) {
            return next(new UnauthorizedError('Authentication required'));
        }

        const [scheme, token] = authorizationHeader.split(' ');
        if (scheme !== 'Bearer' || !token) {
            return next(new UnauthorizedError('Invalid authorization header'));
        }

        const { userId } = verifyAuthToken(token);
        setAuthenticatedUserId(req, userId);
        return next();
    } catch (error) {
        return next(new UnauthorizedError('Invalid or expired token'));
    }
}
