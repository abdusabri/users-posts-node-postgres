import { getDb } from './client';

function assertTestEnvironment() {
    if (process.env.NODE_ENV !== 'test') {
        throw new Error('[database]: Test database reset is only available when NODE_ENV=test.');
    }
}

export async function resetTestDatabase() {
    assertTestEnvironment();

    const db = await getDb();
    await db.execute(
        'truncate table user_hobbies, user_favorite_foods, hobbies, favorite_foods, posts, users restart identity cascade',
    );
}
