import { Request, Response, NextFunction } from 'express';
import { ConflictError, NotFoundError } from '../errors/api-errors';
import { findUserById } from '../db/queries/user-queries';
import {
    createNewPost,
    findPostById,
    findPosts,
    findPostByTitle,
} from '../db/queries/post-queries';

export async function createPost(req: Request, res: Response, next: NextFunction) {
    try {
        const { title, content, authorId } = req.body;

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
