import { relations, sql } from 'drizzle-orm';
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
import {
    FAVORITE_FOOD_MAX_LENGTH,
    HOBBY_NAME_MAX_LENGTH,
    POST_TITLE_MAX_LENGTH,
    USER_EMAIL_MAX_LENGTH,
    USER_NAME_MAX_LENGTH,
} from '../constants-types';

export const users = pgTable('users', {
    id: uuid('id')
        .primaryKey()
        .default(sql`uuidv7()`),
    name: varchar('name', { length: USER_NAME_MAX_LENGTH }).notNull(),
    email: varchar('email', { length: USER_EMAIL_MAX_LENGTH }).notNull().unique(),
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

export const favoriteFoods = pgTable('favorite_foods', {
    id: uuid('id')
        .primaryKey()
        .default(sql`uuidv7()`),
    name: varchar('name', { length: FAVORITE_FOOD_MAX_LENGTH }).notNull().unique(),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).notNull().defaultNow(),
});

export const hobbies = pgTable('hobbies', {
    id: uuid('id')
        .primaryKey()
        .default(sql`uuidv7()`),
    name: varchar('name', { length: HOBBY_NAME_MAX_LENGTH }).notNull().unique(),
    createdAt: timestamp('created_at', { mode: 'date', withTimezone: true }).notNull().defaultNow(),
});

export const userFavoriteFoods = pgTable(
    'user_favorite_foods',
    {
        id: uuid('id')
            .primaryKey()
            .default(sql`uuidv7()`),
        userId: uuid('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        favoriteFoodId: uuid('favorite_food_id')
            .notNull()
            .references(() => favoriteFoods.id, { onDelete: 'cascade' }),
        position: integer('position').notNull(),
        createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
            .notNull()
            .defaultNow(),
    },
    (table) => [
        index('user_favorite_foods_user_id_idx').on(table.userId),
        unique('user_favorite_foods_user_id_favorite_food_id_unique').on(
            table.userId,
            table.favoriteFoodId,
        ),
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
        hobbyId: uuid('hobby_id')
            .notNull()
            .references(() => hobbies.id, { onDelete: 'cascade' }),
        frequencyPerWeek: integer('frequency_per_week').notNull(),
        position: integer('position').notNull(),
        createdAt: timestamp('created_at', { mode: 'date', withTimezone: true })
            .notNull()
            .defaultNow(),
    },
    (table) => [
        index('user_hobbies_user_id_idx').on(table.userId),
        unique('user_hobbies_user_id_hobby_id_unique').on(table.userId, table.hobbyId),
        unique('user_hobbies_user_id_position_unique').on(table.userId, table.position),
        check('user_hobbies_frequency_per_week_check', sql`${table.frequencyPerWeek} >= 1`),
    ],
);

export const usersRelations = relations(users, ({ many }) => ({
    posts: many(posts),
    favoriteFoodLinks: many(userFavoriteFoods),
    hobbyLinks: many(userHobbies),
}));

export const postsRelations = relations(posts, ({ one }) => ({
    author: one(users, {
        fields: [posts.authorId],
        references: [users.id],
    }),
}));

export const favoriteFoodsRelations = relations(favoriteFoods, ({ many }) => ({
    userLinks: many(userFavoriteFoods),
}));

export const hobbiesRelations = relations(hobbies, ({ many }) => ({
    userLinks: many(userHobbies),
}));

export const userFavoriteFoodsRelations = relations(userFavoriteFoods, ({ one }) => ({
    user: one(users, {
        fields: [userFavoriteFoods.userId],
        references: [users.id],
    }),
    favoriteFood: one(favoriteFoods, {
        fields: [userFavoriteFoods.favoriteFoodId],
        references: [favoriteFoods.id],
    }),
}));

export const userHobbiesRelations = relations(userHobbies, ({ one }) => ({
    user: one(users, {
        fields: [userHobbies.userId],
        references: [users.id],
    }),
    hobby: one(hobbies, {
        fields: [userHobbies.hobbyId],
        references: [hobbies.id],
    }),
}));

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type PostRow = typeof posts.$inferSelect;
export type FavoriteFoodRow = typeof favoriteFoods.$inferSelect;
export type NewFavoriteFoodRow = typeof favoriteFoods.$inferInsert;
export type HobbyRow = typeof hobbies.$inferSelect;
export type NewHobbyRow = typeof hobbies.$inferInsert;
export type UserFavoriteFoodRow = typeof userFavoriteFoods.$inferSelect;
export type NewUserFavoriteFoodRow = typeof userFavoriteFoods.$inferInsert;
export type UserHobbyRow = typeof userHobbies.$inferSelect;
export type NewUserHobbyRow = typeof userHobbies.$inferInsert;
export type UserWithRelations = UserRow & {
    posts: PostRow[];
    favoriteFoodLinks: Array<
        UserFavoriteFoodRow & {
            favoriteFood: FavoriteFoodRow;
        }
    >;
    hobbyLinks: Array<
        UserHobbyRow & {
            hobby: HobbyRow;
        }
    >;
};
