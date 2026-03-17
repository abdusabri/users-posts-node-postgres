import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

type ValidatedRequestData = {
    body?: Request['body'];
    query?: Request['query'];
    params?: Request['params'];
};

export function validateRequest(schema: z.ZodType<ValidatedRequestData>) {
    return (req: Request, _: Response, next: NextFunction) => {
        try {
            const result = schema.parse({
                body: req.body,
                query: req.query,
                params: req.params,
            });

            if (result.body !== undefined) req.body = result.body;
            if (result.query !== undefined) req.query = result.query;
            if (result.params !== undefined) req.params = result.params;

            next();
        } catch (error) {
            next(error);
        }
    };
}
