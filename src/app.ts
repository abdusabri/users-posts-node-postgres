import express from 'express';
import cors from 'cors';
import { userRouter } from './routes/user-routes';
import { errorHandler } from './middleware/error-handler';

export const app = express();

app.use(cors()).use(express.json()).options('*', cors());

app.use('/users', userRouter);

app.use(errorHandler);
