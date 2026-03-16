import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT, PgTransaction } from 'drizzle-orm/pg-core';
import type { PgliteDatabase } from 'drizzle-orm/pglite';
import * as dbSchema from './schema';

export type Database = PgDatabase<PgQueryResultHKT, typeof dbSchema> & {
    query: NodePgDatabase<typeof dbSchema>['query'] & PgliteDatabase<typeof dbSchema>['query'];
};

export type DatabaseExecutor =
    | PgDatabase<PgQueryResultHKT, typeof dbSchema>
    | PgTransaction<PgQueryResultHKT, typeof dbSchema>;

export type TestDatabaseClient = {
    exec: (statement: string) => Promise<unknown>;
};

export type BaseDatabaseState = {
    close: () => Promise<void>;
};

export type RuntimeDatabaseState = BaseDatabaseState & {
    kind: 'runtime';
    db: NodePgDatabase<typeof dbSchema>;
};

export type TestDatabaseState = BaseDatabaseState & {
    kind: 'test';
    db: PgliteDatabase<typeof dbSchema>;
};

export type DatabaseState = RuntimeDatabaseState | TestDatabaseState;
