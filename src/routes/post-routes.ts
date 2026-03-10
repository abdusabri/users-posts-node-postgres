import { Router } from 'express';
import { z } from 'zod';
import { validateRequest } from '../middleware/validate-request';
import { createPost, getPostById, getPosts } from '../controllers/post-controller';
import { isValidId } from '../db/utils/id-validation';

const createPostSchema = z.object({
    body: z.object({
        title: z
            .string('Title is required')
            .min(3, 'Title is too short')
            .max(200, 'Title is too long')
            .trim(),
        content: z.string('Content is required').min(1, 'Content cannot be empty'),
        authorId: z
            .string('Author id is required')
            .refine((id) => isValidId(id), 'Invalid author id'),
    }),
});

const getPostByIdSchema = z.object({
    params: z.object({
        id: z.string().refine((id) => isValidId(id), 'Invalid id'),
    }),
});

export const postRouter = Router();

postRouter.get('/', getPosts);

postRouter.get('/:id', validateRequest(getPostByIdSchema), getPostById);

postRouter.post('/', validateRequest(createPostSchema), createPost);
