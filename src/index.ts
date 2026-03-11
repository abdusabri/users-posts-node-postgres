import mongoose from 'mongoose';
import { app } from './app';
import { errorMessages } from './constants-types';
import { env } from './env';

async function start() {
    try {
        await mongoose.connect(env.MONGODB_URI);
        app.listen(env.PORT, () => {
            console.log(`[server]: Server is running at http://localhost:${env.PORT}`);
        });
    } catch (error) {
        console.error(errorMessages.failedToConnectToMongoDb, error);
        process.exit(1);
    }
}

start();
