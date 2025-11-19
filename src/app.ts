import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { userRouter } from './routes/user-routes';
import { errorHandler } from './middleware/error-handler';
import { NotFoundError } from './errors/api-errors';

export const app = express();

app.use(helmet()).use(cors()).use(express.json()).options('*', cors());

app.use('/users', userRouter);

app.all('*', (_, __, next) => {
    next(new NotFoundError('Route not found'));
});

app.use(errorHandler);
