import { asc, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT, PgTransaction } from 'drizzle-orm/pg-core';
import { SORT_ORDER_ASC, type SortOrder } from '../../constants-types';
import { uuidv7 } from 'uuidv7';
import { getDb } from '../client';
import type { IPost } from '../models/post-model';
import type { IHobby, IUser, IUserWithPassword } from '../models/user-model';
import * as dbSchema from '../schema';
import {
    favoriteFoods,
    hobbies,
    posts,
    type FavoriteFoodRow,
    type HobbyRow,
    type UserRow,
    userFavoriteFoods,
    userHobbies,
    users,
} from '../schema';

type UpdateUserInput = {
    name?: string;
    favoriteFoods?: string[];
    hobbies?: IHobby[];
};

type DatabaseExecutor =
    | PgDatabase<PgQueryResultHKT, typeof dbSchema>
    | PgTransaction<PgQueryResultHKT, typeof dbSchema>;

function getUniqueFavoriteFoods(favoriteFoods?: string[]) {
    if (!favoriteFoods) {
        return undefined;
    }

    const favoriteFoodsByName = new Map<string, string>();

    favoriteFoods.forEach((favoriteFood) => {
        if (!favoriteFoodsByName.has(favoriteFood)) {
            favoriteFoodsByName.set(favoriteFood, favoriteFood);
        }
    });

    return [...favoriteFoodsByName.values()];
}

function getUniqueHobbies(hobbies?: IHobby[]) {
    if (!hobbies) {
        return undefined;
    }

    const hobbiesByName = new Map<string, IHobby>();

    hobbies.forEach((hobby) => {
        if (!hobbiesByName.has(hobby.name)) {
            hobbiesByName.set(hobby.name, hobby);
        }
    });

    return [...hobbiesByName.values()];
}

function getRequiredId(idsByName: Map<string, string>, name: string, entityName: string) {
    const id = idsByName.get(name);

    if (!id) {
        throw new Error(`${entityName} \"${name}\" is missing after synchronization`);
    }

    return id;
}

async function ensureFavoriteFoodRows(
    executor: DatabaseExecutor,
    names: string[],
): Promise<FavoriteFoodRow[]> {
    if (names.length === 0) {
        return [];
    }

    await executor
        .insert(favoriteFoods)
        .values(names.map((name) => ({ id: uuidv7(), name })))
        .onConflictDoNothing({ target: favoriteFoods.name });

    return executor.select().from(favoriteFoods).where(inArray(favoriteFoods.name, names));
}

async function ensureHobbyRows(
    executor: DatabaseExecutor,
    hobbyValues: IHobby[],
): Promise<HobbyRow[]> {
    if (hobbyValues.length === 0) {
        return [];
    }

    const hobbyNames = hobbyValues.map(({ name }) => name);

    await executor
        .insert(hobbies)
        .values(hobbyNames.map((name) => ({ id: uuidv7(), name })))
        .onConflictDoNothing({ target: hobbies.name });

    return executor.select().from(hobbies).where(inArray(hobbies.name, hobbyNames));
}

async function replaceUserFavoriteFoods(
    executor: DatabaseExecutor,
    userId: string,
    names: string[],
): Promise<void> {
    await executor.delete(userFavoriteFoods).where(eq(userFavoriteFoods.userId, userId));

    if (names.length === 0) {
        return;
    }

    const favoriteFoodRows = await ensureFavoriteFoodRows(executor, names);
    const favoriteFoodIdsByName = new Map(
        favoriteFoodRows.map((favoriteFood) => [favoriteFood.name, favoriteFood.id]),
    );

    await executor.insert(userFavoriteFoods).values(
        names.map((name, index) => ({
            id: uuidv7(),
            userId,
            favoriteFoodId: getRequiredId(favoriteFoodIdsByName, name, 'Favorite food'),
            position: index,
        })),
    );
}

async function replaceUserHobbies(
    executor: DatabaseExecutor,
    userId: string,
    hobbyValues: IHobby[],
): Promise<void> {
    await executor.delete(userHobbies).where(eq(userHobbies.userId, userId));

    if (hobbyValues.length === 0) {
        return;
    }

    const hobbyRows = await ensureHobbyRows(executor, hobbyValues);
    const hobbyIdsByName = new Map(hobbyRows.map((hobby) => [hobby.name, hobby.id]));

    await executor.insert(userHobbies).values(
        hobbyValues.map((hobby, index) => ({
            id: uuidv7(),
            userId,
            hobbyId: getRequiredId(hobbyIdsByName, hobby.name, 'Hobby'),
            frequencyPerWeek: hobby.frequencyPerWeek,
            position: index,
        })),
    );
}

async function getPostsByUserIds(userIds: string[]) {
    if (userIds.length === 0) {
        return new Map<string, IPost[]>();
    }

    const db = await getDb();
    const postRows = await db
        .select({
            id: posts.id,
            title: posts.title,
            content: posts.content,
            author: posts.authorId,
            createdAt: posts.createdAt,
            updatedAt: posts.updatedAt,
        })
        .from(posts)
        .where(inArray(posts.authorId, userIds));

    return postRows.reduce<Map<string, IPost[]>>((postsByAuthorId, post) => {
        const existingPosts = postsByAuthorId.get(post.author) ?? [];
        existingPosts.push(post);
        postsByAuthorId.set(post.author, existingPosts);
        return postsByAuthorId;
    }, new Map());
}

async function getFavoriteFoodsByUserIds(userIds: string[]) {
    if (userIds.length === 0) {
        return new Map<string, string[]>();
    }

    const db = await getDb();
    const favoriteFoodRows = await db
        .select({
            userId: userFavoriteFoods.userId,
            name: favoriteFoods.name,
            position: userFavoriteFoods.position,
        })
        .from(userFavoriteFoods)
        .innerJoin(favoriteFoods, eq(userFavoriteFoods.favoriteFoodId, favoriteFoods.id))
        .where(inArray(userFavoriteFoods.userId, userIds))
        .orderBy(asc(userFavoriteFoods.userId), asc(userFavoriteFoods.position));

    return favoriteFoodRows.reduce<Map<string, string[]>>((foodsByUserId, favoriteFood) => {
        const existingFoods = foodsByUserId.get(favoriteFood.userId) ?? [];
        existingFoods.push(favoriteFood.name);
        foodsByUserId.set(favoriteFood.userId, existingFoods);
        return foodsByUserId;
    }, new Map());
}

async function getHobbiesByUserIds(userIds: string[]) {
    if (userIds.length === 0) {
        return new Map<string, IHobby[]>();
    }

    const db = await getDb();
    const hobbyRows = await db
        .select({
            userId: userHobbies.userId,
            name: hobbies.name,
            frequencyPerWeek: userHobbies.frequencyPerWeek,
            position: userHobbies.position,
        })
        .from(userHobbies)
        .innerJoin(hobbies, eq(userHobbies.hobbyId, hobbies.id))
        .where(inArray(userHobbies.userId, userIds))
        .orderBy(asc(userHobbies.userId), asc(userHobbies.position));

    return hobbyRows.reduce<Map<string, IHobby[]>>((hobbiesByUserId, hobby) => {
        const existingHobbies = hobbiesByUserId.get(hobby.userId) ?? [];
        existingHobbies.push({
            name: hobby.name,
            frequencyPerWeek: hobby.frequencyPerWeek,
        });
        hobbiesByUserId.set(hobby.userId, existingHobbies);
        return hobbiesByUserId;
    }, new Map());
}

async function hydrateUsers(userRows: UserRow[]): Promise<IUser[]> {
    const userIds = userRows.map((user) => user.id);
    const [favoriteFoodsByUserId, hobbiesByUserId, postsByUserId] = await Promise.all([
        getFavoriteFoodsByUserIds(userIds),
        getHobbiesByUserIds(userIds),
        getPostsByUserIds(userIds),
    ]);

    return userRows.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        favoriteFoods: favoriteFoodsByUserId.get(user.id) ?? [],
        hobbies: hobbiesByUserId.get(user.id) ?? [],
        posts: postsByUserId.get(user.id) ?? [],
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
    }));
}

export async function findUserByEmail(email: string): Promise<IUser | null> {
    const db = await getDb();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (!user) {
        return null;
    }

    const [hydratedUser] = await hydrateUsers([user]);
    return hydratedUser ?? null;
}

export async function findUserByEmailWithPassword(
    email: string,
): Promise<IUserWithPassword | null> {
    const db = await getDb();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (!user) {
        return null;
    }

    const [hydratedUser] = await hydrateUsers([user]);

    return {
        ...hydratedUser,
        passwordHash: user.passwordHash,
    } satisfies IUserWithPassword;
}

export async function createNewUser(
    name: string,
    email: string,
    passwordHash: string,
    favoriteFoods?: string[],
    hobbies?: IHobby[],
): Promise<IUser | null> {
    const db = await getDb();
    const uniqueFavoriteFoodNames = getUniqueFavoriteFoods(favoriteFoods) ?? [];
    const uniqueHobbyValues = getUniqueHobbies(hobbies) ?? [];

    const [createdUser] = await db.transaction(async (tx) => {
        const [user] = await tx
            .insert(users)
            .values({ id: uuidv7(), name, email, passwordHash })
            .returning();

        await replaceUserFavoriteFoods(tx, user.id, uniqueFavoriteFoodNames);
        await replaceUserHobbies(tx, user.id, uniqueHobbyValues);

        return [user];
    });

    const user = await findUserById(createdUser.id);
    return user;
}

export async function findUsers(sortOrder?: SortOrder, search?: string): Promise<IUser[]> {
    const db = await getDb();
    const searchFilter = search
        ? or(ilike(users.name, `%${search}%`), ilike(users.email, `%${search}%`))
        : undefined;

    const userRows =
        sortOrder === undefined
            ? await db.select().from(users).where(searchFilter)
            : await db
                  .select()
                  .from(users)
                  .where(searchFilter)
                  .orderBy(
                      sortOrder === SORT_ORDER_ASC ? asc(users.createdAt) : desc(users.createdAt),
                  );

    return hydrateUsers(userRows);
}

export async function findUserById(id: string): Promise<IUser | null> {
    const db = await getDb();
    const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);

    if (!user) {
        return null;
    }

    const [hydratedUser] = await hydrateUsers([user]);
    return hydratedUser ?? null;
}

export async function updateUserById(id: string, updates: UpdateUserInput): Promise<IUser | null> {
    const db = await getDb();
    const uniqueFavoriteFoodNames = getUniqueFavoriteFoods(updates.favoriteFoods);
    const uniqueHobbyValues = getUniqueHobbies(updates.hobbies);

    await db.transaction(async (tx) => {
        await tx
            .update(users)
            .set({
                ...(updates.name !== undefined ? { name: updates.name } : {}),
                updatedAt: new Date(),
            })
            .where(eq(users.id, id));

        if (uniqueFavoriteFoodNames !== undefined) {
            await replaceUserFavoriteFoods(tx, id, uniqueFavoriteFoodNames);
        }

        if (uniqueHobbyValues !== undefined) {
            await replaceUserHobbies(tx, id, uniqueHobbyValues);
        }
    });

    return findUserById(id);
}

export async function deleteUserById(id: string): Promise<void> {
    const db = await getDb();
    await db.delete(users).where(eq(users.id, id));
}
