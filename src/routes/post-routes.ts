import { Router } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validate-request';
import { authenticateRequest } from '../middleware/authenticate-request';
import {
    POST_CONTENT_MIN_LENGTH,
    POST_TITLE_MAX_LENGTH,
    POST_TITLE_MIN_LENGTH,
} from '../constants-types/field-limits';
import { createPost, deletePost, getPostById, getPosts } from '../controllers/post-controller';
import { isValidId } from '../db/utils/id-validation';

const createPostSchema = z.object({
    body: z.object({
        title: z
            .string('Title is required')
            .min(POST_TITLE_MIN_LENGTH, 'Title is too short')
            .max(POST_TITLE_MAX_LENGTH, 'Title is too long')
            .trim(),
        content: z
            .string('Content is required')
            .min(POST_CONTENT_MIN_LENGTH, 'Content cannot be empty'),
    }),
});

const getPostByIdSchema = z.object({
    params: z.object({
        id: z.string().refine((id) => isValidId(id), 'Invalid id'),
    }),
});

const deletePostSchema = z.object({
    params: z.object({
        id: z.string().refine((id) => isValidId(id), 'Invalid id'),
    }),
});

export const postRouter = Router();

postRouter.get('/', getPosts);

postRouter.get('/:id', validateRequest(getPostByIdSchema), getPostById);

postRouter.use(authenticateRequest);

postRouter.post('/', validateRequest(createPostSchema), createPost);

postRouter.delete('/:id', validateRequest(deletePostSchema), deletePost);
