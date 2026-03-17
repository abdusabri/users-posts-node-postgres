import type { NextFunction, Request, Response } from 'express';
import { toAuthenticatedRequest } from '../auth/authenticated-request';
import { errorMessages } from '../constants-types';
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

function isPostOwnedByAuthenticatedUser(authorId: string, authenticatedUserId: string) {
    return authorId === authenticatedUserId;
}

export async function createPost(req: Request, res: Response, next: NextFunction) {
    try {
        const authenticatedRequest = toAuthenticatedRequest(req);
        const { title, content } = req.body;
        const { authenticatedUserId: authorId } = authenticatedRequest;

        const author = await findUserById(authorId);
        if (!author) {
            return next(new NotFoundError(errorMessages.authorNotFound));
        }

        const existingPost = await findPostByTitle(title);
        if (existingPost) {
            return next(new ConflictError(errorMessages.postTitleAlreadyExists));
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
            return next(new NotFoundError(errorMessages.postNotFound));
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
            return next(new NotFoundError(errorMessages.postNotFound));
        }

        if (!isPostOwnedByAuthenticatedUser(post.author, authenticatedUserId)) {
            return next(new ForbiddenError(errorMessages.canOnlyUpdateOwnPosts));
        }

        const existingPost = await findPostByTitle(title);
        if (existingPost && existingPost.id !== id) {
            return next(new ConflictError(errorMessages.postTitleAlreadyExists));
        }

        const updatedPost = await updatePostById(id, title, content);

        if (!updatedPost) {
            return next(new NotFoundError(errorMessages.postNotFound));
        }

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
            return next(new NotFoundError(errorMessages.postNotFound));
        }

        if (!isPostOwnedByAuthenticatedUser(post.author, authenticatedUserId)) {
            return next(new ForbiddenError(errorMessages.canOnlyDeleteOwnPosts));
        }

        const hasDeletedPost = await deletePostById(id);

        if (!hasDeletedPost) {
            return next(new NotFoundError(errorMessages.postNotFound));
        }

        return res.status(204).send();
    } catch (error) {
        return next(error);
    }
}
