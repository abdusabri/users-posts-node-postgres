import { Router, Request, Response } from 'express';

export const userRouter = Router();

userRouter.post('/', (req: Request, res: Response) => {
    res.send({}).status(201);
});

userRouter.get('/', (req: Request, res: Response) => {
    res.send([]).status(200);
});
