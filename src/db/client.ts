import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import path from 'path';
import { Pool } from 'pg';
import { env } from '../env';
import * as schema from './schema';
import type { Database, DatabaseState, TestDatabaseClient } from './types';

type PgliteUuidExtensionModule = typeof import('@electric-sql/pglite/dist/pg_uuidv7/index.js');

const migrationsFolder = path.resolve(process.cwd(), 'drizzle');

let databaseStatePromise: Promise<DatabaseState> | undefined;

function isTestEnvironment() {
    return process.env.NODE_ENV === 'test';
}

function getPgliteUuidExtensionPath() {
    return path.resolve(
        process.cwd(),
        'node_modules/@electric-sql/pglite/dist/pg_uuidv7/index.cjs',
    );
}

async function configureTestDatabase(client: TestDatabaseClient) {
    await client.exec('create extension if not exists pg_uuidv7');
    await client.exec(`
        create or replace function uuidv7()
        returns uuid
        language sql
        as $$
            select uuid_generate_v7();
        $$
    `);
}

async function createDatabaseState() {
    if (isTestEnvironment()) {
        return createTestDatabaseState();
    }

    return createRuntimeDatabaseState();
}

async function createTestDatabaseState(): Promise<DatabaseState> {
    const [{ PGlite }, extensionModule, { drizzle: drizzlePglite }] = await Promise.all([
        import('@electric-sql/pglite'),
        import(getPgliteUuidExtensionPath()) as Promise<PgliteUuidExtensionModule>,
        import('drizzle-orm/pglite'),
    ]);
    const { pg_uuidv7 } = extensionModule;
    const client = await PGlite.create({
        dataDir: 'memory://',
        extensions: { pg_uuidv7 },
    });

    await configureTestDatabase(client);

    return {
        kind: 'test',
        db: drizzlePglite(client, { schema }),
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
        close: async () => {
            await pool.end();
        },
    };
}

async function getDatabaseState(): Promise<DatabaseState> {
    if (!databaseStatePromise) {
        databaseStatePromise = createDatabaseState();
    }

    return databaseStatePromise;
}

export async function getDb(): Promise<Database> {
    const { db } = await getDatabaseState();
    return db;
}

export async function verifyDatabaseConnection() {
    const db = await getDb();
    await db.execute(sql`select 1`);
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

export async function closeDatabase() {
    if (!databaseStatePromise) {
        return;
    }

    const { close } = await databaseStatePromise;
    await close();
    databaseStatePromise = undefined;
}
