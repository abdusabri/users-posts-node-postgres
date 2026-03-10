import type { Request } from 'express';
import { UnauthorizedError } from '../errors/api-errors';
import { AuthenticatedRequest } from '../constants-types/auth';

export function setAuthenticatedUserId(req: Request, userId: string) {
    Reflect.set(req, 'authenticatedUserId', userId);
}

export function isAuthenticatedRequest(req: Request): req is AuthenticatedRequest {
    const authenticatedUserId = Reflect.get(req, 'authenticatedUserId');

    return typeof authenticatedUserId === 'string' && authenticatedUserId.length > 0;
}

export function toAuthenticatedRequest(req: Request) {
    if (!isAuthenticatedRequest(req)) {
        throw new UnauthorizedError('Authentication required');
    }

    return req;
}
