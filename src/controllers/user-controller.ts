import { Request, Response, NextFunction } from 'express';
import { User } from '../db/models/user-model';
import { ConflictError } from '../errors/api-errors';
import { SORT_ORDER_ASC } from '../constants/sort-order';

export async function createUser(req: Request, res: Response, next: NextFunction) {
    try {
        const { name, email } = req.body;
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return next(new ConflictError('Email already exists'));
        }
        const user = await User.create({ name, email });
        return res.status(201).json(user);
    } catch (error) {
        return next(error);
    }
}

export async function getUsers(req: Request, res: Response, next: NextFunction) {
    try {
        const direction = req.query.created === SORT_ORDER_ASC ? 1 : -1;
        const users = await User.find().sort({ createdAt: direction });
        return res.status(200).json(users);
    } catch (error) {
        return next(error);
    }
}
