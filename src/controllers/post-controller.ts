import { Request, Response, NextFunction } from 'express';
import { toAuthenticatedRequest } from '../auth/authenticated-request';
import { ConflictError, ForbiddenError, NotFoundError } from '../errors/api-errors';
import { findUserById } from '../db/queries/user-queries';
import {
    createNewPost,
    deletePostById,
    findPostById,
    findPosts,
    findPostByTitle,
    updatePostById,
} from '../db/queries/post-queries';

function isPostOwnedByAuthenticatedUser(
    authorId: { toString(): string },
    authenticatedUserId: string,
) {
    return authorId.toString() === authenticatedUserId;
}

export async function createPost(req: Request, res: Response, next: NextFunction) {
    try {
        const authenticatedRequest = toAuthenticatedRequest(req);
        const { title, content } = req.body;
        const { authenticatedUserId: authorId } = authenticatedRequest;

        const author = await findUserById(authorId);
        if (!author) {
            return next(new NotFoundError('Author not found'));
        }

        const existingPost = await findPostByTitle(title);
        if (existingPost) {
            return next(new ConflictError('Post title already exists'));
        }

        const post = await createNewPost(title, content, authorId);
        return res.status(201).json(post);
    } catch (error) {
        return next(error);
    }
}

export async function getPosts(_: Request, res: Response, next: NextFunction) {
    try {
        const posts = await findPosts();
        return res.status(200).json(posts);
    } catch (error) {
        return next(error);
    }
}

export async function getPostById(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const post = await findPostById(id);

        if (!post) {
            return next(new NotFoundError('Post not found'));
        }

        return res.status(200).json(post);
    } catch (error) {
        return next(error);
    }
}

export async function updatePost(req: Request, res: Response, next: NextFunction) {
    try {
        const authenticatedRequest = toAuthenticatedRequest(req);
        const { id } = req.params;
        const { title, content } = req.body;
        const { authenticatedUserId } = authenticatedRequest;
        const post = await findPostById(id);

        if (!post) {
            return next(new NotFoundError('Post not found'));
        }

        if (!isPostOwnedByAuthenticatedUser(post.author, authenticatedUserId)) {
            return next(new ForbiddenError('You can only update your own posts'));
        }

        const existingPost = await findPostByTitle(title);
        if (existingPost && existingPost.id !== id) {
            return next(new ConflictError('Post title already exists'));
        }

        const updatedPost = await updatePostById(id, title, content);
        return res.status(200).json(updatedPost);
    } catch (error) {
        return next(error);
    }
}

export async function deletePost(req: Request, res: Response, next: NextFunction) {
    try {
        const authenticatedRequest = toAuthenticatedRequest(req);
        const { id } = req.params;
        const { authenticatedUserId } = authenticatedRequest;
        const post = await findPostById(id);

        if (!post) {
            return next(new NotFoundError('Post not found'));
        }

        if (!isPostOwnedByAuthenticatedUser(post.author, authenticatedUserId)) {
            return next(new ForbiddenError('You can only delete your own posts'));
        }

        await deletePostById(id);
        return res.status(204).send();
    } catch (error) {
        return next(error);
    }
}
