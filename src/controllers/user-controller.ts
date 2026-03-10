import { Request, Response, NextFunction } from 'express';
import { ConflictError, NotFoundError } from '../errors/api-errors';
import {
    findUserByEmail,
    createNewUser,
    findUsers,
    findUserById,
    updateUserName,
    deleteUserById,
} from '../db/queries/user-queries';
import { isSortOrder } from '../constants-types/sort-order';

export async function createUser(req: Request, res: Response, next: NextFunction) {
    try {
        const { name, email, favoriteFoods, hobbies } = req.body;
        const existingUser = await findUserByEmail(email);
        if (existingUser) {
            return next(new ConflictError('Email already exists'));
        }
        const user = await createNewUser(name, email, favoriteFoods, hobbies);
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
            return next(new NotFoundError('User not found'));
        }
        return res.status(200).json(user);
    } catch (error) {
        return next(error);
    }
}

export async function updateUser(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const { name } = req.body;

        const user = await findUserById(id);
        if (!user) {
            return next(new NotFoundError('User not found'));
        }

        const updatedUser = await updateUserName(id, name);
        return res.status(200).json(updatedUser);
    } catch (error) {
        return next(error);
    }
}

export async function deleteUser(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = req.params;
        const user = await findUserById(id);
        if (!user) {
            return next(new NotFoundError('User not found'));
        }

        await deleteUserById(id);
        return res.status(204).send();
    } catch (error) {
        return next(error);
    }
}
