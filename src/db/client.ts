import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type { PgliteDatabase } from 'drizzle-orm/pglite';
import path from 'path';
import { Pool } from 'pg';
import { env } from '../env';
import * as schema from './schema';

type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

type RuntimeDatabaseState = {
    kind: 'runtime';
    db: NodePgDatabase<typeof schema>;
    close: () => Promise<void>;
    execute: (statement: string) => Promise<void>;
};

type TestDatabaseState = {
    kind: 'test';
    db: PgliteDatabase<typeof schema>;
    close: () => Promise<void>;
    execute: (statement: string) => Promise<void>;
};

type DatabaseState = RuntimeDatabaseState | TestDatabaseState;

const migrationsFolder = path.resolve(process.cwd(), 'drizzle');

let databaseStatePromise: Promise<DatabaseState> | undefined;

function isTestEnvironment() {
    return process.env.NODE_ENV === 'test';
}

async function createTestDatabaseState(): Promise<DatabaseState> {
    const [{ PGlite }, { drizzle: drizzlePglite }] = await Promise.all([
        import('@electric-sql/pglite'),
        import('drizzle-orm/pglite'),
    ]);
    const extensionModulePath = path.resolve(
        process.cwd(),
        'node_modules/@electric-sql/pglite/dist/pg_uuidv7/index.cjs',
    );
    const { pg_uuidv7 } = require(extensionModulePath);
    const client = await PGlite.create({
        dataDir: 'memory://',
        extensions: { pg_uuidv7 },
    });

    await client.exec('create extension if not exists pg_uuidv7');
    await client.exec(`
        create or replace function uuidv7()
        returns uuid
        language sql
        as $$
            select uuid_generate_v7();
        $$
    `);

    return {
        kind: 'test',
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
        kind: 'runtime',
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

export async function getDb(): Promise<Database> {
    const { db } = await getDatabaseState();
    return db;
}

export async function initializeDatabase() {
    const { execute } = await getDatabaseState();
    await execute('select 1');
}

export async function migrateDatabase() {
    const databaseState = await getDatabaseState();

    if (databaseState.kind === 'test') {
        const { migrate } = await import('drizzle-orm/pglite/migrator');
        await migrate(databaseState.db, { migrationsFolder });
        return;
    }

    const { migrate } = await import('drizzle-orm/node-postgres/migrator');
    await migrate(databaseState.db, { migrationsFolder });
}

export async function resetDatabase() {
    const { execute } = await getDatabaseState();

    await execute('delete from user_hobbies');
    await execute('delete from user_favorite_foods');
    await execute('delete from hobbies');
    await execute('delete from favorite_foods');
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
