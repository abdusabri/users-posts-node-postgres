import mongoose from 'mongoose';
import { app } from './app';
import { env } from './env';

async function start() {
    try {
        await mongoose.connect(env.MONGODB_URI);
        app.listen(env.PORT, () => {
            console.log(`[server]: Server is running at http://localhost:${env.PORT}`);
        });
    } catch (error) {
        console.error('Failed to connect to MongoDB', error);
        process.exit(1);
    }
}

start();
