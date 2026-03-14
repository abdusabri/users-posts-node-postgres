import {
    check,
    index,
    integer,
    pgTable,
    text,
    timestamp,
    unique,
    uuid,
    varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import {
    FAVORITE_FOOD_MAX_LENGTH,
    HOBBY_NAME_MAX_LENGTH,
    POST_TITLE_MAX_LENGTH,
    USER_NAME_MAX_LENGTH,
} from '../constants-types';

export const users = pgTable('users', {
    id: uuid('id')
        .primaryKey()
        .default(sql`uuidv7()`),
    name: varchar('name', { length: USER_NAME_MAX_LENGTH }).notNull(),
    email: varchar('email', { length: 320 }).notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true }).notNull().defaultNow(),
});

export const posts = pgTable(
    'posts',
    {
        id: uuid('id')
            .primaryKey()
            .default(sql`uuidv7()`),
        title: varchar('title', { length: POST_TITLE_MAX_LENGTH }).notNull().unique(),
        content: text('content').notNull(),
        authorId: uuid('author_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
            .notNull()
            .defaultNow(),
        updatedAt: timestamp('updated_at', { mode: 'date', withTimezone: true })
            .notNull()
            .defaultNow(),
    },
    (table) => [index('posts_author_id_idx').on(table.authorId)],
);

export const userFavoriteFoods = pgTable(
    'user_favorite_foods',
    {
        id: uuid('id')
            .primaryKey()
            .default(sql`uuidv7()`),
        userId: uuid('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        name: varchar('name', { length: FAVORITE_FOOD_MAX_LENGTH }).notNull(),
        position: integer('position').notNull(),
        createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
            .notNull()
            .defaultNow(),
    },
    (table) => [
        index('user_favorite_foods_user_id_idx').on(table.userId),
        unique('user_favorite_foods_user_id_name_unique').on(table.userId, table.name),
        unique('user_favorite_foods_user_id_position_unique').on(table.userId, table.position),
    ],
);

export const userHobbies = pgTable(
    'user_hobbies',
    {
        id: uuid('id')
            .primaryKey()
            .default(sql`uuidv7()`),
        userId: uuid('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        name: varchar('name', { length: HOBBY_NAME_MAX_LENGTH }).notNull(),
        frequencyPerWeek: integer('frequency_per_week').notNull(),
        position: integer('position').notNull(),
        createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
            .notNull()
            .defaultNow(),
    },
    (table) => [
        index('user_hobbies_user_id_idx').on(table.userId),
        unique('user_hobbies_user_id_name_unique').on(table.userId, table.name),
        unique('user_hobbies_user_id_position_unique').on(table.userId, table.position),
        check('user_hobbies_frequency_per_week_check', sql`${table.frequencyPerWeek} >= 1`),
    ],
);
