import { Router } from 'express';
import { validateRequest } from '../middleware/validate-request';
import { authenticateRequest } from '../middleware/authenticate-request';
import {
    createPost,
    deletePost,
    getPostById,
    getPosts,
    updatePost,
} from '../controllers/post-controller';
import {
    createPostSchema,
    deletePostSchema,
    getPostByIdSchema,
    putPostSchema,
} from './post-route-schemas';

export {
    createPostSchema,
    deletePostSchema,
    getPostByIdSchema,
    postIdParamsSchema,
    postRequestBodySchema,
    putPostSchema,
} from './post-route-schemas';

export const postRouter = Router();

postRouter.get('/', getPosts);

postRouter.get('/:id', validateRequest(getPostByIdSchema), getPostById);

postRouter.use(authenticateRequest);

postRouter.post('/', validateRequest(createPostSchema), createPost);

postRouter.put('/:id', validateRequest(putPostSchema), updatePost);

postRouter.delete('/:id', validateRequest(deletePostSchema), deletePost);
