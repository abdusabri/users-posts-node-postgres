import { asc, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import {
    SORT_ORDER_ASC,
    type IHobby,
    type IUser,
    type IUserWithPassword,
    type SortOrder,
    type UpdateUserInput,
} from '../../constants-types';
import { getDb } from '../client';
import {
    favoriteFoods,
    hobbies,
    type FavoriteFoodRow,
    type HobbyRow,
    userFavoriteFoods,
    userHobbies,
    users,
} from '../schema';
import type { DatabaseExecutor } from '../types';

function getUniqueValues<TValue>(
    values: readonly TValue[] | undefined,
    getKey: (value: TValue) => string,
) {
    if (!values) {
        return undefined;
    }

    const uniqueValuesByKey = new Map<string, TValue>();

    values.forEach((value) => {
        const key = getKey(value);

        if (!uniqueValuesByKey.has(key)) {
            uniqueValuesByKey.set(key, value);
        }
    });

    return [...uniqueValuesByKey.values()];
}

function getUniqueFavoriteFoods(favoriteFoods?: string[]) {
    return getUniqueValues(favoriteFoods, (favoriteFood) => favoriteFood);
}

function getUniqueHobbies(hobbies?: IHobby[]) {
    return getUniqueValues(hobbies, ({ name }) => name);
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
        .values(names.map((name) => ({ name })))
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
        .values(hobbyNames.map((name) => ({ name })))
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
            userId,
            hobbyId: getRequiredId(hobbyIdsByName, hobby.name, 'Hobby'),
            frequencyPerWeek: hobby.frequencyPerWeek,
            position: index,
        })),
    );
}

const userRecordQueryOptions = {
    with: {
        posts: true,
        favoriteFoodLinks: {
            with: {
                favoriteFood: true,
            },
        },
        hobbyLinks: {
            with: {
                hobby: true,
            },
        },
    },
} as const;

async function findUserRecordById(id: string) {
    const db = await getDb();

    return db.query.users.findFirst({
        where: eq(users.id, id),
        ...userRecordQueryOptions,
    });
}

async function findUserRecordByEmail(email: string) {
    const db = await getDb();

    return db.query.users.findFirst({
        where: eq(users.email, email),
        ...userRecordQueryOptions,
    });
}

async function findUserRecords(sortOrder?: SortOrder, search?: string) {
    const db = await getDb();
    const where = search
        ? or(ilike(users.name, `%${search}%`), ilike(users.email, `%${search}%`))
        : undefined;

    if (sortOrder === undefined) {
        return db.query.users.findMany({
            where,
            ...userRecordQueryOptions,
        });
    }

    return db.query.users.findMany({
        where,
        orderBy: sortOrder === SORT_ORDER_ASC ? asc(users.createdAt) : desc(users.createdAt),
        ...userRecordQueryOptions,
    });
}

type UserRecordWithRelations = NonNullable<Awaited<ReturnType<typeof findUserRecordById>>>;

function mapUser(record: UserRecordWithRelations): IUser {
    const favoriteFoodLinks = [...record.favoriteFoodLinks].sort(
        (left, right) => left.position - right.position,
    );
    const hobbyLinks = [...record.hobbyLinks].sort((left, right) => left.position - right.position);

    return {
        id: record.id,
        name: record.name,
        email: record.email,
        favoriteFoods: favoriteFoodLinks.map(({ favoriteFood }) => favoriteFood.name),
        hobbies: hobbyLinks.map(({ hobby, frequencyPerWeek }) => ({
            name: hobby.name,
            frequencyPerWeek,
        })),
        posts: record.posts.map((post) => ({
            id: post.id,
            title: post.title,
            content: post.content,
            author: post.authorId,
            createdAt: post.createdAt,
            updatedAt: post.updatedAt,
        })),
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
    } satisfies IUser;
}

function mapUserWithPassword(record: UserRecordWithRelations): IUserWithPassword {
    return {
        ...mapUser(record),
        passwordHash: record.passwordHash,
    } satisfies IUserWithPassword;
}

export async function findUserByEmail(email: string): Promise<IUser | null> {
    const user = await findUserRecordByEmail(email);

    if (!user) {
        return null;
    }

    return mapUser(user);
}

export async function findUserByEmailWithPassword(
    email: string,
): Promise<IUserWithPassword | null> {
    const user = await findUserRecordByEmail(email);

    if (!user) {
        return null;
    }

    return mapUserWithPassword(user);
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
        const [user] = await tx.insert(users).values({ name, email, passwordHash }).returning();

        await replaceUserFavoriteFoods(tx, user.id, uniqueFavoriteFoodNames);
        await replaceUserHobbies(tx, user.id, uniqueHobbyValues);

        return [user];
    });

    const user = await findUserById(createdUser.id);
    return user;
}

export async function findUsers(sortOrder?: SortOrder, search?: string): Promise<IUser[]> {
    const userRows = await findUserRecords(sortOrder, search);
    return userRows.map(mapUser);
}

export async function findUserById(id: string): Promise<IUser | null> {
    const user = await findUserRecordById(id);

    if (!user) {
        return null;
    }

    return mapUser(user);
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
