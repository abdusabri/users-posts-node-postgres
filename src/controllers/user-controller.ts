import { Request, Response, NextFunction } from 'express';
import { ConflictError } from '../errors/api-errors';
import { findUserByEmail, createNewUser, findAllUsers } from '../db/queries/user-queries';
import { isSortOrder } from '../constants-types/sort-order';

export async function createUser(req: Request, res: Response, next: NextFunction) {
    try {
        const { name, email } = req.body;
        const existingUser = await findUserByEmail(email);
        if (existingUser) {
            return next(new ConflictError('Email already exists'));
        }
        const user = await createNewUser(name, email);
        return res.status(201).json(user);
    } catch (error) {
        return next(error);
    }
}

export async function getUsers(req: Request, res: Response, next: NextFunction) {
    try {
        const sortOrder = isSortOrder(req.query.created) ? req.query.created : undefined;
        const users = await findAllUsers(sortOrder);
        return res.status(200).json(users);
    } catch (error) {
        return next(error);
    }
}
