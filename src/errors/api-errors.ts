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

export class NotFoundError extends APIError {
    constructor(message: string = 'Resource not found') {
        super(message, 404);
    }
}

export class ConflictError extends APIError {
    constructor(message: string) {
        super(message, 409);
    }
}

export class InternalServerError extends APIError {
    constructor(message: string = 'Internal Server Error') {
        super(message, 500);
    }
}
