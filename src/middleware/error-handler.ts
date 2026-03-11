import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { errorMessages } from '../constants-types';
import { APIError, InternalServerError, ValidationError } from '../errors/api-errors';

export const errorHandler = (
    err: Error | APIError | ZodError,
    _: Request,
    res: Response,
    __: NextFunction,
) => {
    console.error(err);

    if (err instanceof ZodError) {
        const validationError = new ValidationError(errorMessages.validationFailed);
        return res.status(validationError.status).json({
            error: validationError.message,
            details: err.issues.map((issue) => ({
                path: issue.path.join('.'),
                message: issue.message,
            })),
        });
    }

    if (err instanceof APIError) {
        return res.status(err.status).json({
            error: err.message,
        });
    }

    const internalError = new InternalServerError();
    return res.status(internalError.status).json({
        error: internalError.message,
    });
};
