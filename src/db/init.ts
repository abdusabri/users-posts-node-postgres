import { errorMessages } from '../constants-types';
import { closeDatabase, migrateDatabase, verifyDatabaseConnection } from './client';

async function initializeSchema() {
    try {
        await verifyDatabaseConnection();
        await migrateDatabase();
        console.log('[database]: Migrations applied');
    } catch (error) {
        console.error(errorMessages.failedToConnectToDatabase, error);
        process.exitCode = 1;
    } finally {
        await closeDatabase();
    }
}

void initializeSchema();
