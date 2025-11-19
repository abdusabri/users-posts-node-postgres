import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { userRouter } from './routes/user-routes';
import { errorHandler } from './middleware/error-handler';
import { NotFoundError } from './errors/api-errors';
import { env } from './env';

export const app = express();

app.use(helmet());
app.use(
    cors({
        origin: env.ALLOWED_ORIGINS,
    }),
);
app.use(express.json());

app.use('/users', userRouter);

app.all('*', (_, __, next) => {
    next(new NotFoundError('Route not found'));
});

app.use(errorHandler);
