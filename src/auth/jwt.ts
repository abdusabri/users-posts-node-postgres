import jwt from 'jsonwebtoken';
import { AUTH_TOKEN_EXPIRES_IN, errorMessages } from '../constants-types';
import { UnauthorizedError } from '../errors/api-errors';
import { env } from '../env';

export function createAuthToken(userId: string) {
    return jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: AUTH_TOKEN_EXPIRES_IN });
}

export function verifyAuthToken(token: string) {
    const payload = jwt.verify(token, env.JWT_SECRET);

    if (
        typeof payload === 'string' ||
        typeof payload.sub !== 'string' ||
        payload.sub.length === 0
    ) {
        throw new UnauthorizedError(errorMessages.invalidTokenPayload);
    }

    return {
        userId: payload.sub,
    };
}
