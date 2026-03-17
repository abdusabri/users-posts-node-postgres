import { z } from 'zod';
import {
    POST_CONTENT_MIN_LENGTH,
    POST_TITLE_MAX_LENGTH,
    POST_TITLE_MIN_LENGTH,
    validationMessages,
} from '../constants-types';
import { isValidId } from '../db/utils/id-validation';

export const postRequestBodySchema = z.object({
    title: z
        .string(validationMessages.titleRequired)
        .min(POST_TITLE_MIN_LENGTH, validationMessages.titleTooShort)
        .max(POST_TITLE_MAX_LENGTH, validationMessages.titleTooLong)
        .trim(),
    content: z
        .string(validationMessages.contentRequired)
        .min(POST_CONTENT_MIN_LENGTH, validationMessages.contentCannotBeEmpty),
});

export const createPostSchema = z.object({
    body: postRequestBodySchema,
});

export const postIdParamsSchema = z.object({
    id: z.string().refine((id) => isValidId(id), validationMessages.invalidId),
});

export const getPostByIdSchema = z.object({
    params: postIdParamsSchema,
});

export const deletePostSchema = z.object({
    params: postIdParamsSchema,
});

export const putPostSchema = z.object({
    params: postIdParamsSchema,
    body: postRequestBodySchema,
});
