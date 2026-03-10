import { Router } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validate-request';
import {
    createUser,
    getUsers,
    getUserById,
    updateUser,
    deleteUser,
} from '../controllers/user-controller';
import { SORT_ORDER_ASC, SORT_ORDER_DESC } from '../constants-types/sort-order';
import { isValidId } from '../db/utils/id-validation';

const nameSchema = z
    .string('Name is required')
    .min(3, 'Name is too short')
    .max(100, 'Name is too long')
    .trim();

const favoriteFoodSchema = z
    .string('Favorite food cannot be empty')
    .min(3, 'Favorite food must be at least 3 characters')
    .max(50, 'Favorite food is too long')
    .trim();

const hobbySchema = z.object({
    name: z
        .string('Hobby name is required')
        .min(3, 'Hobby name is too short')
        .max(100, 'Hobby name is too long')
        .trim(),
    frequencyPerWeek: z
        .number('Frequency per week must be a number')
        .int('Frequency per week must be an integer')
        .min(1, 'Frequency per week must be at least 1'),
});

const createUserSchema = z.object({
    body: z.object({
        name: nameSchema,
        email: z.email('Valid email is required').toLowerCase().trim(),
        favoriteFoods: z.array(favoriteFoodSchema).optional(),
        hobbies: z.array(hobbySchema).optional(),
    }),
});

const getUsersSchema = z.object({
    query: z.object({
        created: z.enum([SORT_ORDER_ASC, SORT_ORDER_DESC]).optional(),
        search: z.string().optional(),
    }),
});

const getUserByIdSchema = z.object({
    params: z.object({
        id: z.string().refine((id) => isValidId(id), 'Invalid id'),
    }),
});

const patchUserSchema = z.object({
    params: z.object({
        id: z.string().refine((id) => isValidId(id), 'Invalid id'),
    }),
    body: z.object({
        name: nameSchema,
    }),
});

const deleteUserSchema = z.object({
    params: z.object({
        id: z.string().refine((id) => isValidId(id), 'Invalid id'),
    }),
});

export const userRouter = Router();

userRouter.post('/', validateRequest(createUserSchema), createUser);

userRouter.get('/', validateRequest(getUsersSchema), getUsers);

userRouter.get('/:id', validateRequest(getUserByIdSchema), getUserById);

userRouter.patch('/:id', validateRequest(patchUserSchema), updateUser);

userRouter.delete('/:id', validateRequest(deleteUserSchema), deleteUser);
