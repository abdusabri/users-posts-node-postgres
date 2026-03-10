import jwt from 'jsonwebtoken';
import { AUTH_TOKEN_EXPIRES_IN } from '../constants-types/auth';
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
        throw new Error('Invalid token payload');
    }

    return {
        userId: payload.sub,
    };
}
