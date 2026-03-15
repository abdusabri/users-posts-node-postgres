import { app } from './app';
import { closeDatabase, verifyDatabaseConnection } from './db/client';
import { errorMessages } from './constants-types';
import { env } from './env';

async function start() {
    try {
        await verifyDatabaseConnection();
        const server = app.listen(env.PORT, () => {
            console.log(`[server]: Server is running at http://localhost:${env.PORT}`);
        });

        const shutdown = async (signal: string) => {
            console.log(`[server]: Received ${signal}, shutting down`);
            server.close(async () => {
                await closeDatabase();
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
        console.error(errorMessages.failedToConnectToDatabase, error);
        process.exit(1);
    }
}

start();
