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
    SORT_ORDER_ASC,
    SORT_ORDER_DESC,
    USER_NAME_MAX_LENGTH,
    validationMessages,
} from '../constants-types';
import { isValidId } from '../db/utils/id-validation';
import { emailSchema, passwordSchema } from './auth-schemas';

export const nameSchema = z
    .string(validationMessages.nameRequired)
    .min(NAME_MIN_LENGTH, validationMessages.nameTooShort)
    .max(USER_NAME_MAX_LENGTH, validationMessages.nameTooLong)
    .trim();

export const favoriteFoodSchema = z
    .string(validationMessages.favoriteFoodCannotBeEmpty)
    .min(
        FAVORITE_FOOD_MIN_LENGTH,
        validationMessages.favoriteFoodMinLength(FAVORITE_FOOD_MIN_LENGTH),
    )
    .max(FAVORITE_FOOD_MAX_LENGTH, validationMessages.favoriteFoodTooLong)
    .trim();

export const hobbySchema = z.object({
    name: z
        .string(validationMessages.hobbyNameRequired)
        .min(HOBBY_NAME_MIN_LENGTH, validationMessages.hobbyNameTooShort)
        .max(HOBBY_NAME_MAX_LENGTH, validationMessages.hobbyNameTooLong)
        .trim(),
    frequencyPerWeek: z
        .number(validationMessages.frequencyPerWeekMustBeNumber)
        .int(validationMessages.frequencyPerWeekMustBeInteger)
        .min(
            HOBBY_FREQUENCY_MIN_PER_WEEK,
            validationMessages.frequencyPerWeekMin(HOBBY_FREQUENCY_MIN_PER_WEEK),
        ),
});

export const createUserRequestBodySchema = z.object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    favoriteFoods: z.array(favoriteFoodSchema).optional(),
    hobbies: z.array(hobbySchema).optional(),
});

export const createUserSchema = z.object({
    body: createUserRequestBodySchema,
});

export const getUsersQuerySchema = z.object({
    created: z.enum([SORT_ORDER_ASC, SORT_ORDER_DESC]).optional(),
    search: z.string().optional(),
});

export const getUsersSchema = z.object({
    query: getUsersQuerySchema,
});

export const userIdParamsSchema = z.object({
    id: z.string().refine((id) => isValidId(id), validationMessages.invalidId),
});

export const getUserByIdSchema = z.object({
    params: userIdParamsSchema,
});

export const patchUserRequestBodySchema = z
    .object({
        name: nameSchema.optional(),
        favoriteFoods: z.array(favoriteFoodSchema).optional(),
        hobbies: z.array(hobbySchema).optional(),
    })
    .refine(
        ({ name, favoriteFoods, hobbies }) =>
            name !== undefined || favoriteFoods !== undefined || hobbies !== undefined,
        {
            message: validationMessages.atLeastOneFieldIsRequired,
        },
    );

export const patchUserSchema = z.object({
    params: userIdParamsSchema,
    body: patchUserRequestBodySchema,
});

export const deleteUserSchema = z.object({
    params: userIdParamsSchema,
});

export const userRouter = Router();

userRouter.post('/', validateRequest(createUserSchema), createUser);

userRouter.get('/', validateRequest(getUsersSchema), getUsers);

userRouter.get('/:id', validateRequest(getUserByIdSchema), getUserById);

userRouter.use(authenticateRequest);

userRouter.patch('/:id', validateRequest(patchUserSchema), updateUser);

userRouter.delete('/:id', validateRequest(deleteUserSchema), deleteUser);
