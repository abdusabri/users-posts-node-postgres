import { closeDatabase, migrateDatabase, resetDatabase } from '../../src/db/client';

beforeAll(async () => {
    await migrateDatabase();
    await resetDatabase();
});

beforeEach(async () => {
    await resetDatabase();
});

afterAll(async () => {
    await closeDatabase();
});
