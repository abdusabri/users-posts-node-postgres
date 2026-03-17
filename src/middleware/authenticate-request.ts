import type { NextFunction, Request, Response } from 'express';
import { setAuthenticatedUserId } from '../auth/authenticated-request';
import { verifyAuthToken } from '../auth/jwt';
import { AUTHORIZATION_SCHEME_BEARER, errorMessages } from '../constants-types';
import { UnauthorizedError } from '../errors/api-errors';

export function authenticateRequest(req: Request, res: Response, next: NextFunction) {
    try {
        const authorizationHeader = req.headers.authorization;
        if (!authorizationHeader) {
            return next(new UnauthorizedError(errorMessages.authenticationRequired));
        }

        const [scheme, token] = authorizationHeader.split(' ');
        if (scheme !== AUTHORIZATION_SCHEME_BEARER || !token) {
            return next(new UnauthorizedError(errorMessages.invalidAuthorizationHeader));
        }

        const { userId } = verifyAuthToken(token);
        setAuthenticatedUserId(req, userId);
        return next();
    } catch (error) {
        if (error instanceof UnauthorizedError) {
            return next(error);
        }

        return next(new UnauthorizedError(errorMessages.invalidOrExpiredToken));
    }
}
