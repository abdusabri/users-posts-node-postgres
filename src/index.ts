import mongoose from 'mongoose';
import { app } from './app';
import { errorMessages } from './constants-types';
import { env } from './env';

async function start() {
    try {
        await mongoose.connect(env.MONGODB_URI);
        const server = app.listen(env.PORT, () => {
            console.log(`[server]: Server is running at http://localhost:${env.PORT}`);
        });

        const shutdown = async (signal: string) => {
            console.log(`[server]: Received ${signal}, shutting down`);
            server.close(async () => {
                await mongoose.disconnect();
                process.exit(0);
            });
        };

        process.on('SIGINT', () => {
            void shutdown('SIGINT');
        });

        process.on('SIGTERM', () => {
            void shutdown('SIGTERM');
        });
    } catch (error) {
        console.error(errorMessages.failedToConnectToMongoDb, error);
        process.exit(1);
    }
}

start();
