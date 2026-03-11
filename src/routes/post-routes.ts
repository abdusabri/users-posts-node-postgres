import { Router } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validate-request';
import { authenticateRequest } from '../middleware/authenticate-request';
import {
    POST_CONTENT_MIN_LENGTH,
    POST_TITLE_MAX_LENGTH,
    POST_TITLE_MIN_LENGTH,
    validationMessages,
} from '../constants-types';
import {
    createPost,
    deletePost,
    getPostById,
    getPosts,
    updatePost,
} from '../controllers/post-controller';
import { isValidId } from '../db/utils/id-validation';

const postRequestBodySchema = z.object({
    title: z
        .string(validationMessages.titleRequired)
        .min(POST_TITLE_MIN_LENGTH, validationMessages.titleTooShort)
        .max(POST_TITLE_MAX_LENGTH, validationMessages.titleTooLong)
        .trim(),
    content: z
        .string(validationMessages.contentRequired)
        .min(POST_CONTENT_MIN_LENGTH, validationMessages.contentCannotBeEmpty),
});

const createPostSchema = z.object({
    body: postRequestBodySchema,
});

const getPostByIdSchema = z.object({
    params: z.object({
        id: z.string().refine((id) => isValidId(id), validationMessages.invalidId),
    }),
});

const deletePostSchema = z.object({
    params: z.object({
        id: z.string().refine((id) => isValidId(id), validationMessages.invalidId),
    }),
});

const putPostSchema = z.object({
    params: z.object({
        id: z.string().refine((id) => isValidId(id), validationMessages.invalidId),
    }),
    body: postRequestBodySchema,
});

export const postRouter = Router();

postRouter.get('/', getPosts);

postRouter.get('/:id', validateRequest(getPostByIdSchema), getPostById);

postRouter.use(authenticateRequest);

postRouter.post('/', validateRequest(createPostSchema), createPost);

postRouter.put('/:id', validateRequest(putPostSchema), updatePost);

postRouter.delete('/:id', validateRequest(deletePostSchema), deletePost);
