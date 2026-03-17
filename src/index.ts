import { app } from './app';
import { closeDatabase, verifyDatabaseConnection } from './db/client';
import { errorMessages } from './constants-types';
import { env } from './env';

const FORCE_CLOSE_CONNECTIONS_DELAY_MS = 10_000;
const FORCE_EXIT_DELAY_MS = 15_000;

function logFatalError(eventName: string, error: unknown) {
    console.error(`[server]: ${eventName}`, error);
}

async function start() {
    try {
        await verifyDatabaseConnection();
        const server = app.listen(env.PORT, () => {
            console.log(`[server]: Server is running at http://localhost:${env.PORT}`);
        });

        let isShuttingDown = false;
        let forceCloseConnectionsTimer: NodeJS.Timeout | undefined;
        let forceExitTimer: NodeJS.Timeout | undefined;

        const cleanupAndExit = async (exitCode: number) => {
            if (forceCloseConnectionsTimer) {
                clearTimeout(forceCloseConnectionsTimer);
            }

            if (forceExitTimer) {
                clearTimeout(forceExitTimer);
            }

            try {
                await closeDatabase();
                process.exit(exitCode);
            } catch (error) {
                console.error('[server]: Failed to close database during shutdown', error);
                process.exit(1);
            }
        };

        const shutdown = (eventName: string, exitCode = 0) => {
            if (isShuttingDown) {
                console.log(
                    `[server]: ${eventName} received while shutdown is already in progress`,
                );
                return;
            }

            isShuttingDown = true;
            console.log(`[server]: Received ${eventName}, shutting down`);

            server.close((error) => {
                if (error) {
                    console.error('[server]: Failed to close HTTP server during shutdown', error);
                    void cleanupAndExit(1);
                    return;
                }

                void cleanupAndExit(exitCode);
            });

            setImmediate(() => {
                server.closeIdleConnections();
            });

            forceCloseConnectionsTimer = setTimeout(() => {
                console.warn(
                    `[server]: Force closing remaining connections after ${FORCE_CLOSE_CONNECTIONS_DELAY_MS}ms`,
                );
                server.closeAllConnections();
            }, FORCE_CLOSE_CONNECTIONS_DELAY_MS);
            forceCloseConnectionsTimer.unref();

            forceExitTimer = setTimeout(() => {
                console.error(`[server]: Forced shutdown timed out after ${FORCE_EXIT_DELAY_MS}ms`);
                process.exit(1);
            }, FORCE_EXIT_DELAY_MS);
            forceExitTimer.unref();
        };

        process.once('SIGINT', () => {
            shutdown('SIGINT');
        });

        process.once('SIGTERM', () => {
            shutdown('SIGTERM');
        });

        process.once('uncaughtException', (error, origin) => {
            process.exitCode = 1;
            logFatalError(`uncaughtException (${origin})`, error);
            shutdown('uncaughtException', 1);
        });

        process.once('unhandledRejection', (reason) => {
            process.exitCode = 1;
            logFatalError('unhandledRejection', reason);
            shutdown('unhandledRejection', 1);
        });
    } catch (error) {
        console.error(errorMessages.failedToConnectToDatabase, error);
        process.exit(1);
    }
}

start();
