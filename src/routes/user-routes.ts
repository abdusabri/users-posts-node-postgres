import { Router, Request, Response } from 'express';
import { User } from '../db/models/user-model';

export const userRouter = Router();

userRouter.post('/', async (req: Request, res: Response) => {
    try {
        const { name, email } = req.body ?? {};
        if (!name || !email) {
            return res.status(400).json({ message: 'name and email are required' });
        }

        const user = await User.create({ name, email });
        return res.status(201).json(user);
    } catch (error) {
        if (
            error &&
            typeof error === 'object' &&
            'code' in error &&
            (error as { code?: number }).code === 11000
        ) {
            return res.status(409).json({ message: 'email already exists' });
        }
        console.error('Failed to create user', error);
        return res.status(500).json({ message: 'Failed to create user' });
    }
});

userRouter.get('/', async (req: Request, res: Response) => {
    try {
        const direction = req.query.created === 'asc' ? 1 : -1;
        const users = await User.find().sort({ createdAt: direction });
        return res.status(200).json(users);
    } catch (error) {
        console.error('Failed to fetch users', error);
        return res.status(500).json({ message: 'Failed to fetch users' });
    }
});
