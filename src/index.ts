import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import { env } from './env';

const app: Express = express();
app.use(cors()).use(express.json()).options('*', cors());

app.post('/users', (req: Request, res: Response) => {
    res.send({}).status(201);
});
app.get('/users', (req: Request, res: Response) => {
    res.send([]).status(200);
});

app.listen(env.PORT, () => {
    console.log(`[server]: Server is running at http://localhost:${env.PORT}`);
});
