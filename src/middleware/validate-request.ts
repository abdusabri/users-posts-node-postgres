import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';

export function validateRequest(schema: z.ZodTypeAny) {
    return (req: Request, _: Response, next: NextFunction) => {
        try {
            schema.parse({
                body: req.body,
                query: req.query,
                params: req.params,
            });
            next();
        } catch (error) {
            next(error);
        }
    };
}
