import { asc, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import { SORT_ORDER_ASC, type SortOrder } from '../../constants-types';
import { uuidv7 } from 'uuidv7';
import { getDb } from '../client';
import type { IPost } from '../models/post-model';
import type { IHobby, IUser, IUserWithPassword } from '../models/user-model';
import { posts, userFavoriteFoods, userHobbies, users } from '../schema';

type UpdateUserInput = {
    name?: string;
    favoriteFoods?: string[];
    hobbies?: IHobby[];
};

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
            name: userFavoriteFoods.name,
            position: userFavoriteFoods.position,
        })
        .from(userFavoriteFoods)
        .where(inArray(userFavoriteFoods.userId, userIds))
        .orderBy(asc(userFavoriteFoods.position));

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
            name: userHobbies.name,
            frequencyPerWeek: userHobbies.frequencyPerWeek,
            position: userHobbies.position,
        })
        .from(userHobbies)
        .where(inArray(userHobbies.userId, userIds))
        .orderBy(asc(userHobbies.position));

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

async function hydrateUsers(userRows: (typeof users.$inferSelect)[]): Promise<IUser[]> {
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

export async function findUserByEmail(email: string) {
    const db = await getDb();
    const [user] = await db
        .select({
            id: users.id,
            name: users.name,
            email: users.email,
            createdAt: users.createdAt,
            updatedAt: users.updatedAt,
        })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

    if (!user) {
        return null;
    }

    const [hydratedUser] = await hydrateUsers([{ ...user, passwordHash: '' }]);
    return hydratedUser ?? null;
}

export async function findUserByEmailWithPassword(email: string) {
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
) {
    const db = await getDb();
    const uniqueFavoriteFoods = getUniqueFavoriteFoods(favoriteFoods);
    const uniqueHobbies = getUniqueHobbies(hobbies);

    const [createdUser] = await db.transaction(async (tx) => {
        const [user] = await tx
            .insert(users)
            .values({ id: uuidv7(), name, email, passwordHash })
            .returning();

        if (uniqueFavoriteFoods && uniqueFavoriteFoods.length > 0) {
            await tx.insert(userFavoriteFoods).values(
                uniqueFavoriteFoods.map((favoriteFood, index) => ({
                    id: uuidv7(),
                    userId: user.id,
                    name: favoriteFood,
                    position: index,
                })),
            );
        }

        if (uniqueHobbies && uniqueHobbies.length > 0) {
            await tx.insert(userHobbies).values(
                uniqueHobbies.map((hobby, index) => ({
                    id: uuidv7(),
                    userId: user.id,
                    name: hobby.name,
                    frequencyPerWeek: hobby.frequencyPerWeek,
                    position: index,
                })),
            );
        }

        return [user];
    });

    const user = await findUserById(createdUser.id);
    return user;
}

export async function findUsers(sortOrder?: SortOrder, search?: string) {
    const db = await getDb();
    const searchFilter = search
        ? or(ilike(users.name, `%${search}%`), ilike(users.email, `%${search}%`))
        : undefined;

    const query = db.select().from(users);

    if (searchFilter) {
        query.where(searchFilter);
    }

    if (sortOrder) {
        query.orderBy(sortOrder === SORT_ORDER_ASC ? asc(users.createdAt) : desc(users.createdAt));
    }

    const userRows = await query;
    return hydrateUsers(userRows);
}

export async function findUserById(id: string) {
    const db = await getDb();
    const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);

    if (!user) {
        return null;
    }

    const [hydratedUser] = await hydrateUsers([user]);
    return hydratedUser ?? null;
}

export async function updateUserById(id: string, updates: UpdateUserInput) {
    const db = await getDb();
    const uniqueFavoriteFoods = getUniqueFavoriteFoods(updates.favoriteFoods);
    const uniqueHobbies = getUniqueHobbies(updates.hobbies);

    await db.transaction(async (tx) => {
        await tx
            .update(users)
            .set({
                ...(updates.name !== undefined ? { name: updates.name } : {}),
                updatedAt: new Date(),
            })
            .where(eq(users.id, id));

        if (uniqueFavoriteFoods !== undefined) {
            await tx.delete(userFavoriteFoods).where(eq(userFavoriteFoods.userId, id));

            if (uniqueFavoriteFoods.length > 0) {
                await tx.insert(userFavoriteFoods).values(
                    uniqueFavoriteFoods.map((favoriteFood, index) => ({
                        id: uuidv7(),
                        userId: id,
                        name: favoriteFood,
                        position: index,
                    })),
                );
            }
        }

        if (uniqueHobbies !== undefined) {
            await tx.delete(userHobbies).where(eq(userHobbies.userId, id));

            if (uniqueHobbies.length > 0) {
                await tx.insert(userHobbies).values(
                    uniqueHobbies.map((hobby, index) => ({
                        id: uuidv7(),
                        userId: id,
                        name: hobby.name,
                        frequencyPerWeek: hobby.frequencyPerWeek,
                        position: index,
                    })),
                );
            }
        }
    });

    return findUserById(id);
}

export async function deleteUserById(id: string) {
    const db = await getDb();
    await db.delete(users).where(eq(users.id, id));
}
