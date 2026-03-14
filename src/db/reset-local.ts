import { config } from 'dotenv';
import { Client } from 'pg';
import { z } from 'zod';

config();

const localDatabaseHosts = new Set(['localhost', '127.0.0.1', '::1']);

const booleanEnvSchema = z.preprocess((value) => {
    if (typeof value === 'boolean') {
        return value;
    }

    if (typeof value === 'string') {
        const normalizedValue = value.trim().toLowerCase();
        if (normalizedValue === 'true') {
            return true;
        }

        if (normalizedValue === 'false') {
            return false;
        }
    }

    return value;
}, z.boolean());

const resetLocalDatabaseEnvSchema = z.object({
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//),
    DATABASE_SSL: booleanEnvSchema.default(false),
    DATABASE_SSL_REJECT_UNAUTHORIZED: booleanEnvSchema.default(true),
});

const parsed = resetLocalDatabaseEnvSchema.safeParse(process.env);

if (!parsed.success) {
    console.error(z.treeifyError(parsed.error));
    process.exit(1);
}

const env = parsed.data;

function quoteIdentifier(value: string) {
    return `"${value.split('"').join('""')}"`;
}

function getSslConfig() {
    if (!env.DATABASE_SSL) {
        return undefined;
    }

    return {
        rejectUnauthorized: env.DATABASE_SSL_REJECT_UNAUTHORIZED,
    };
}

function assertLocalDatabase(databaseUrl: URL) {
    if (!localDatabaseHosts.has(databaseUrl.hostname)) {
        throw new Error(
            '[database]: Refusing to reset a non-local database. DATABASE_URL must use localhost, 127.0.0.1, or ::1.',
        );
    }

    const databaseName = databaseUrl.pathname.replace(/^\//, '');

    if (!databaseName) {
        throw new Error('[database]: DATABASE_URL must include a database name.');
    }

    if (databaseName === 'postgres') {
        throw new Error('[database]: Refusing to reset the postgres maintenance database.');
    }
}

async function resetLocalDatabase() {
    const databaseUrl = new URL(env.DATABASE_URL);
    assertLocalDatabase(databaseUrl);

    const databaseName = databaseUrl.pathname.replace(/^\//, '');
    const adminDatabaseUrl = new URL(env.DATABASE_URL);
    adminDatabaseUrl.pathname = '/postgres';

    const adminClient = new Client({
        connectionString: adminDatabaseUrl.toString(),
        ssl: getSslConfig(),
    });

    await adminClient.connect();

    try {
        await adminClient.query(
            `
                select pg_terminate_backend(pid)
                from pg_stat_activity
                where datname = $1
                  and pid <> pg_backend_pid()
            `,
            [databaseName],
        );
        await adminClient.query(`drop database if exists ${quoteIdentifier(databaseName)}`);
        await adminClient.query(`create database ${quoteIdentifier(databaseName)}`);
    } finally {
        await adminClient.end();
    }

    console.log(`[database]: Reset local database ${databaseName}`);
}

void resetLocalDatabase().catch((error: unknown) => {
    console.error('[database]: Failed to reset local database', error);
    process.exitCode = 1;
});
