import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import swaggerDocument from './swagger.json';
import { authRouter } from './routes/auth-routes';
import { userRouter } from './routes/user-routes';
import { postRouter } from './routes/post-routes';
import { errorMessages } from './constants-types';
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

app.get('/health', (_, res) => {
    res.status(200).json({ status: 'ok' });
});

app.use('/auth', authRouter);

app.use('/users', userRouter);

app.use('/posts', postRouter);

const swaggerDocs = {
    ...swaggerDocument,
    servers: [
        {
            url: '/',
            description: 'Current server',
        },
    ],
};

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

app.all('*', (_, __, next) => {
    next(new NotFoundError(errorMessages.routeNotFound));
});

app.use(errorHandler);
