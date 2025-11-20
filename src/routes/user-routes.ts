import { Router } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validate-request';
import { createUser, getUsers, getUserById } from '../controllers/user-controller';
import { SORT_ORDER_ASC, SORT_ORDER_DESC } from '../constants-types/sort-order';
import { isValidId } from '../db/utils/id-validation';

const createUserSchema = z.object({
    body: z.object({
        name: z
            .string('Name is required')
            .min(3, 'Name is too short')
            .max(100, 'Name is too long')
            .trim(),
        email: z.email('Valid email is required').toLowerCase().trim(),
    }),
});

const getUsersSchema = z.object({
    query: z.object({
        created: z.enum([SORT_ORDER_ASC, SORT_ORDER_DESC]).optional(),
    }),
});

const getUserByIdSchema = z.object({
    params: z.object({
        id: z.string().refine((id) => isValidId(id), 'Invalid id'),
    }),
});

export const userRouter = Router();

userRouter.post('/', validateRequest(createUserSchema), createUser);

userRouter.get('/', validateRequest(getUsersSchema), getUsers);

userRouter.get('/:id', validateRequest(getUserByIdSchema), getUserById);
