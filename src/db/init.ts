import { errorMessages } from '../constants-types';
import { closeDatabase, ensureDatabaseSchema, initializeDatabase } from './client';

async function initializeSchema() {
    try {
        await initializeDatabase();
        await ensureDatabaseSchema();
        console.log('[database]: Schema is ready');
    } catch (error) {
        console.error(errorMessages.failedToConnectToDatabase, error);
        process.exitCode = 1;
    } finally {
        await closeDatabase();
    }
}

void initializeSchema();
