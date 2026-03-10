import { Router } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validate-request';
import { authenticateRequest } from '../middleware/authenticate-request';
import {
    createUser,
    getUsers,
    getUserById,
    updateUser,
    deleteUser,
} from '../controllers/user-controller';
import {
    FAVORITE_FOOD_MAX_LENGTH,
    FAVORITE_FOOD_MIN_LENGTH,
    HOBBY_FREQUENCY_MIN_PER_WEEK,
    HOBBY_NAME_MAX_LENGTH,
    HOBBY_NAME_MIN_LENGTH,
    NAME_MIN_LENGTH,
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    SORT_ORDER_ASC,
    SORT_ORDER_DESC,
    USER_NAME_MAX_LENGTH,
} from '../constants-types';
import { isValidId } from '../db/utils/id-validation';

const nameSchema = z
    .string('Name is required')
    .min(NAME_MIN_LENGTH, 'Name is too short')
    .max(USER_NAME_MAX_LENGTH, 'Name is too long')
    .trim();

const favoriteFoodSchema = z
    .string('Favorite food cannot be empty')
    .min(
        FAVORITE_FOOD_MIN_LENGTH,
        `Favorite food must be at least ${FAVORITE_FOOD_MIN_LENGTH} characters`,
    )
    .max(FAVORITE_FOOD_MAX_LENGTH, 'Favorite food is too long')
    .trim();

const passwordSchema = z
    .string('Password is required')
    .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
    .max(PASSWORD_MAX_LENGTH, 'Password is too long');

const hobbySchema = z.object({
    name: z
        .string('Hobby name is required')
        .min(HOBBY_NAME_MIN_LENGTH, 'Hobby name is too short')
        .max(HOBBY_NAME_MAX_LENGTH, 'Hobby name is too long')
        .trim(),
    frequencyPerWeek: z
        .number('Frequency per week must be a number')
        .int('Frequency per week must be an integer')
        .min(
            HOBBY_FREQUENCY_MIN_PER_WEEK,
            `Frequency per week must be at least ${HOBBY_FREQUENCY_MIN_PER_WEEK}`,
        ),
});

const createUserSchema = z.object({
    body: z.object({
        name: nameSchema,
        email: z.email('Valid email is required').toLowerCase().trim(),
        password: passwordSchema,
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
    body: z
        .object({
            name: nameSchema.optional(),
            favoriteFoods: z.array(favoriteFoodSchema).optional(),
            hobbies: z.array(hobbySchema).optional(),
        })
        .refine(
            ({ name, favoriteFoods, hobbies }) =>
                name !== undefined || favoriteFoods !== undefined || hobbies !== undefined,
            {
                message: 'At least one field is required',
            },
        ),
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

userRouter.use(authenticateRequest);

userRouter.patch('/:id', validateRequest(patchUserSchema), updateUser);

userRouter.delete('/:id', validateRequest(deleteUserSchema), deleteUser);
