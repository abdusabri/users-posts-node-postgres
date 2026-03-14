import { errorMessages } from '../constants-types';
import { closeDatabase, initializeDatabase, migrateDatabase } from './client';

async function initializeSchema() {
    try {
        await initializeDatabase();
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
