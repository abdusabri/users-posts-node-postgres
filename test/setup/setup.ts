import { closeDatabase, migrateDatabase } from '../../src/db/client';
import { resetTestDatabase } from '../../src/db/test-utils';

beforeAll(async () => {
    await migrateDatabase();
});

beforeEach(async () => {
    await resetTestDatabase();
});

afterAll(async () => {
    await closeDatabase();
});
