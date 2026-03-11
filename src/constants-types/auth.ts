import type { Request } from 'express';

export const AUTH_TOKEN_EXPIRES_IN = '1h';
export const AUTHORIZATION_SCHEME_BEARER = 'Bearer';
export const AUTHENTICATED_USER_ID_KEY = 'authenticatedUserId';
export const JWT_SECRET_MIN_LENGTH = 32;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
export const PASSWORD_SALT_ROUNDS = 10;

export type AuthenticatedRequest = Request & {
    [AUTHENTICATED_USER_ID_KEY]: string;
};
