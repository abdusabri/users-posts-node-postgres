import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { User } from '../db/models/user-model';
import { validateRequest } from '../middleware/validate-request';
import { ConflictError } from '../errors/api-errors';

const SORT_ORDER_ASC = 'asc' as const;
const SORT_ORDER_DESC = 'desc' as const;

const createUserSchema = z.object({
    body: z.object({
        name: z.string().min(3, 'Name is required').trim(),
        email: z.email('Valid email is required').toLowerCase().trim(),
    }),
});

const getUsersSchema = z.object({
    query: z.object({
        created: z.enum([SORT_ORDER_ASC, SORT_ORDER_DESC]).optional(),
    }),
});

export const userRouter = Router();

userRouter.post(
    '/',
    validateRequest(createUserSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { name, email } = req.body;
            const existingUser = await User.findOne({ email });
            if (existingUser) {
                return next(new ConflictError('Email already exists'));
            }
            const user = await User.create({ name, email });
            return res.status(201).json(user);
        } catch (error) {
            return next(error);
        }
    },
);

userRouter.get(
    '/',
    validateRequest(getUsersSchema),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const direction = req.query.created === SORT_ORDER_ASC ? 1 : -1;
            const users = await User.find().sort({ createdAt: direction });
            return res.status(200).json(users);
        } catch (error) {
            return next(error);
        }
    },
);
