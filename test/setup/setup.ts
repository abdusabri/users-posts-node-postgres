import { closeDatabase, migrateDatabase } from '../../src/db/client';
import { resetTestDatabase } from '../../src/db/test-utils';

beforeAll(async () => {
    await migrateDatabase();
    await resetTestDatabase();
});

beforeEach(async () => {
    await resetTestDatabase();
});

afterAll(async () => {
    await closeDatabase();
});
