import type { NextFunction, Request, Response } from 'express';
import { toAuthenticatedRequest } from '../auth/authenticated-request';
import { hashPassword } from '../auth/password';
import { ConflictError, ForbiddenError, NotFoundError } from '../errors/api-errors';
import {
    findUserByEmail,
    createNewUser,
    findUsers,
    findUserById,
    updateUserById,
    deleteUserById,
} from '../db/queries/user-queries';
import { errorMessages, isSortOrder } from '../constants-types';

export async function createUser(req: Request, res: Response, next: NextFunction) {
    try {
        const { name, email, password, favoriteFoods, hobbies } = req.body;
        const existingUser = await findUserByEmail(email);
        if (existingUser) {
            return next(new ConflictError(errorMessages.emailAlreadyExists));
        }
        const passwordHash = await hashPassword(password);
        const user = await createNewUser(name, email, passwordHash, favoriteFoods, hobbies);
        return res.status(201).json(user);
    } catch (error) {
        return next(error);
    }
}

export async function getUsers(req: Request, res: Response, next: NextFunction) {
    try {
        const sortOrder = isSortOrder(req.query.created) ? req.query.created : undefined;
        const search =
            req.query.search && typeof req.query.search === 'string' ? req.query.search : undefined;
        const users = await findUsers(sortOrder, search);
        return res.status(200).json(users);
    } catch (error) {
        return next(error);
    }
}

export async function getUserById(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const user = await findUserById(id);
        if (!user) {
            return next(new NotFoundError(errorMessages.userNotFound));
        }
        return res.status(200).json(user);
    } catch (error) {
        return next(error);
    }
}

export async function updateUser(req: Request, res: Response, next: NextFunction) {
    try {
        const authenticatedRequest = toAuthenticatedRequest(req);
        const { id } = req.params;
        const { name, favoriteFoods, hobbies } = req.body;
        const { authenticatedUserId } = authenticatedRequest;

        if (id !== authenticatedUserId) {
            return next(new ForbiddenError(errorMessages.canOnlyUpdateOwnAccount));
        }

        const user = await findUserById(id);
        if (!user) {
            return next(new NotFoundError(errorMessages.userNotFound));
        }

        const updatedUser = await updateUserById(id, { name, favoriteFoods, hobbies });

        if (!updatedUser) {
            return next(new NotFoundError(errorMessages.userNotFound));
        }

        return res.status(200).json(updatedUser);
    } catch (error) {
        return next(error);
    }
}

export async function deleteUser(req: Request, res: Response, next: NextFunction) {
    try {
        const authenticatedRequest = toAuthenticatedRequest(req);
        const { id } = req.params;
        const { authenticatedUserId } = authenticatedRequest;

        if (id !== authenticatedUserId) {
            return next(new ForbiddenError(errorMessages.canOnlyDeleteOwnAccount));
        }

        const user = await findUserById(id);
        if (!user) {
            return next(new NotFoundError(errorMessages.userNotFound));
        }

        const hasDeletedUser = await deleteUserById(id);

        if (!hasDeletedUser) {
            return next(new NotFoundError(errorMessages.userNotFound));
        }

        return res.status(204).send();
    } catch (error) {
        return next(error);
    }
}
