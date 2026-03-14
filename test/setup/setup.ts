import { closeDatabase, ensureDatabaseSchema, resetDatabase } from '../../src/db/client';

beforeAll(async () => {
    await ensureDatabaseSchema();
    await resetDatabase();
});

beforeEach(async () => {
    await resetDatabase();
});

afterAll(async () => {
    await closeDatabase();
});
