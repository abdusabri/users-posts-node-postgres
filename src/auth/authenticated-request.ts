import type { Request } from 'express';
import { AUTHENTICATED_USER_ID_KEY, errorMessages } from '../constants-types';
import { UnauthorizedError } from '../errors/api-errors';
import type { AuthenticatedRequest } from '../constants-types';

export function setAuthenticatedUserId(req: Request, userId: string) {
    Reflect.set(req, AUTHENTICATED_USER_ID_KEY, userId);
}

export function isAuthenticatedRequest(req: Request): req is AuthenticatedRequest {
    const authenticatedUserId = Reflect.get(req, AUTHENTICATED_USER_ID_KEY);

    return typeof authenticatedUserId === 'string' && authenticatedUserId.length > 0;
}

export function toAuthenticatedRequest(req: Request) {
    if (!isAuthenticatedRequest(req)) {
        throw new UnauthorizedError(errorMessages.authenticationRequired);
    }

    return req;
}
