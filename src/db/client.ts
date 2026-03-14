import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { PgliteDatabase } from 'drizzle-orm/pglite';
import { Pool } from 'pg';
import { env } from '../env';
import * as schema from './schema';

type DatabaseClient = NodePgDatabase<typeof schema> | PgliteDatabase<typeof schema>;

type DatabaseState = {
    db: DatabaseClient;
    close: () => Promise<void>;
    execute: (statement: string) => Promise<void>;
};

let databaseStatePromise: Promise<DatabaseState> | undefined;

function isTestEnvironment() {
    return process.env.NODE_ENV === 'test';
}

async function createTestDatabaseState(): Promise<DatabaseState> {
    const [{ PGlite }, { drizzle: drizzlePglite }] = await Promise.all([
        import('@electric-sql/pglite'),
        import('drizzle-orm/pglite'),
    ]);
    const client = new PGlite();

    return {
        db: drizzlePglite(client, { schema }),
        execute: async (statement: string) => {
            await client.exec(statement);
        },
        close: async () => {
            await client.close();
        },
    };
}

function createRuntimeDatabaseState(): DatabaseState {
    const ssl = env.DATABASE_SSL
        ? {
              rejectUnauthorized: env.DATABASE_SSL_REJECT_UNAUTHORIZED,
          }
        : undefined;

    const pool = new Pool({
        connectionString: env.DATABASE_URL,
        ssl,
    });

    return {
        db: drizzle(pool, { schema }),
        execute: async (statement: string) => {
            await pool.query(statement);
        },
        close: async () => {
            await pool.end();
        },
    };
}

async function getDatabaseState() {
    if (!databaseStatePromise) {
        databaseStatePromise = isTestEnvironment()
            ? createTestDatabaseState()
            : Promise.resolve(createRuntimeDatabaseState());
    }

    return databaseStatePromise;
}

export async function getDb() {
    const { db } = await getDatabaseState();
    return db;
}

export async function initializeDatabase() {
    const { execute } = await getDatabaseState();
    await execute('select 1');
}

export async function ensureDatabaseSchema() {
    const { execute } = await getDatabaseState();
    const idDefault = isTestEnvironment() ? '' : ' default uuidv7()';

    const statements = [
        `
            create table if not exists users (
                id uuid primary key${idDefault},
                name varchar(100) not null,
                email varchar(320) not null unique,
                password_hash text not null,
                created_at timestamptz not null default now(),
                updated_at timestamptz not null default now()
            )
        `,
        `
            create table if not exists posts (
                id uuid primary key${idDefault},
                title varchar(200) not null unique,
                content text not null,
                author_id uuid not null references users(id) on delete cascade,
                created_at timestamptz not null default now(),
                updated_at timestamptz not null default now()
            )
        `,
        'create index if not exists posts_author_id_idx on posts(author_id)',
        `
            create table if not exists user_favorite_foods (
                id uuid primary key${idDefault},
                user_id uuid not null references users(id) on delete cascade,
                name varchar(50) not null,
                position integer not null,
                created_at timestamptz not null default now(),
                unique(user_id, name),
                unique(user_id, position)
            )
        `,
        'create index if not exists user_favorite_foods_user_id_idx on user_favorite_foods(user_id)',
        `
            create table if not exists user_hobbies (
                id uuid primary key${idDefault},
                user_id uuid not null references users(id) on delete cascade,
                name varchar(100) not null,
                frequency_per_week integer not null check (frequency_per_week >= 1),
                position integer not null,
                created_at timestamptz not null default now(),
                unique(user_id, name),
                unique(user_id, position)
            )
        `,
        'create index if not exists user_hobbies_user_id_idx on user_hobbies(user_id)',
    ];

    for (const statement of statements) {
        await execute(statement);
    }
}

export async function resetDatabase() {
    const { execute } = await getDatabaseState();

    await execute('delete from user_hobbies');
    await execute('delete from user_favorite_foods');
    await execute('delete from posts');
    await execute('delete from users');
}

export async function closeDatabase() {
    if (!databaseStatePromise) {
        return;
    }

    const { close } = await databaseStatePromise;
    await close();
    databaseStatePromise = undefined;
}
