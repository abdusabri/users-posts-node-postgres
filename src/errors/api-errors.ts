import { errorMessages } from '../constants-types';

export class APIError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = this.constructor.name;
        this.status = status;
    }
}

export class ValidationError extends APIError {
    constructor(message: string) {
        super(message, 400);
    }
}

export class UnauthorizedError extends APIError {
    constructor(message: string = errorMessages.authenticationRequired) {
        super(message, 401);
    }
}

export class ForbiddenError extends APIError {
    constructor(message: string = errorMessages.forbidden) {
        super(message, 403);
    }
}

export class NotFoundError extends APIError {
    constructor(message: string = errorMessages.resourceNotFound) {
        super(message, 404);
    }
}

export class ConflictError extends APIError {
    constructor(message: string) {
        super(message, 409);
    }
}

export class InternalServerError extends APIError {
    constructor(message: string = errorMessages.internalServerError) {
        super(message, 500);
    }
}
