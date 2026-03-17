import { asc, desc, eq, or, sql } from 'drizzle-orm';
import {
    SORT_ORDER_ASC,
    errorMessages,
    type IHobby,
    type IUser,
    type IUserWithPassword,
    type SortOrder,
    type UpdateUserInput,
} from '../../constants-types';
import { InternalServerError } from '../../errors/api-errors';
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

const ENTITY_LABEL_FAVORITE_FOOD = 'favorite food';
const ENTITY_LABEL_HOBBY = 'hobby';

type EntityLabel = typeof ENTITY_LABEL_FAVORITE_FOOD | typeof ENTITY_LABEL_HOBBY;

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

function dedupeFavoriteFoodNames(favoriteFoodNames?: string[]) {
    return getUniqueValues(favoriteFoodNames, (favoriteFoodName) => favoriteFoodName);
}

function dedupeHobbiesByName(hobbyValues?: IHobby[]) {
    return getUniqueValues(hobbyValues, ({ name }) => name);
}

function getIdsByName<TNamedRow extends { id: string; name: string }>(
    namedRows: readonly TNamedRow[],
) {
    return new Map(namedRows.map((namedRow) => [namedRow.name, namedRow.id]));
}

function getRequiredIdByName(
    idsByName: ReadonlyMap<string, string>,
    name: string,
    entityLabel: EntityLabel,
) {
    const id = idsByName.get(name);

    if (!id) {
        throw new InternalServerError(errorMessages.missingRelatedEntityId(entityLabel, name));
    }

    return id;
}

function escapeLikeSearchValue(value: string) {
    return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

async function upsertNamedRows(
    executor: DatabaseExecutor,
    table: typeof favoriteFoods,
    names: string[],
): Promise<FavoriteFoodRow[]>;
async function upsertNamedRows(
    executor: DatabaseExecutor,
    table: typeof hobbies,
    names: string[],
): Promise<HobbyRow[]>;
async function upsertNamedRows(
    executor: DatabaseExecutor,
    table: typeof favoriteFoods | typeof hobbies,
    names: string[],
): Promise<FavoriteFoodRow[] | HobbyRow[]> {
    if (names.length === 0) {
        return [];
    }

    return (
        executor
            .insert(table)
            .values(names.map((name) => ({ name })))
            // This currently uses a no-op conflict update so PostgreSQL returns rows for both inserts and conflicts.
            // A future cleanup can switch to DO NOTHING plus a follow-up SELECT to avoid unnecessary updates.
            .onConflictDoUpdate({
                target: table.name,
                set: {
                    name: sql`excluded.name`,
                },
            })
            .returning()
    );
}

async function upsertHobbyRows(
    executor: DatabaseExecutor,
    hobbyValues: IHobby[],
): Promise<HobbyRow[]> {
    const hobbyNames = hobbyValues.map(({ name }) => name);

    return upsertNamedRows(executor, hobbies, hobbyNames);
}

async function upsertFavoriteFoodRows(
    executor: DatabaseExecutor,
    favoriteFoodNames: string[],
): Promise<FavoriteFoodRow[]> {
    return upsertNamedRows(executor, favoriteFoods, favoriteFoodNames);
}

async function insertUserFavoriteFoodLinks(
    executor: DatabaseExecutor,
    userId: string,
    favoriteFoodNames: string[],
) {
    if (favoriteFoodNames.length === 0) {
        return;
    }

    const favoriteFoodRows = await upsertFavoriteFoodRows(executor, favoriteFoodNames);
    const favoriteFoodIdsByName = getIdsByName(favoriteFoodRows);

    await executor.insert(userFavoriteFoods).values(
        favoriteFoodNames.map((favoriteFoodName, index) => ({
            userId,
            favoriteFoodId: getRequiredIdByName(
                favoriteFoodIdsByName,
                favoriteFoodName,
                ENTITY_LABEL_FAVORITE_FOOD,
            ),
            position: index,
        })),
    );
}

async function replaceUserFavoriteFoodLinks(
    executor: DatabaseExecutor,
    userId: string,
    favoriteFoodNames: string[],
) {
    await executor.delete(userFavoriteFoods).where(eq(userFavoriteFoods.userId, userId));

    await insertUserFavoriteFoodLinks(executor, userId, favoriteFoodNames);
}

async function insertUserHobbyLinks(
    executor: DatabaseExecutor,
    userId: string,
    hobbyValues: IHobby[],
) {
    if (hobbyValues.length === 0) {
        return;
    }

    const hobbyRows = await upsertHobbyRows(executor, hobbyValues);
    const hobbyIdsByName = getIdsByName(hobbyRows);

    await executor.insert(userHobbies).values(
        hobbyValues.map((hobby, index) => ({
            userId,
            hobbyId: getRequiredIdByName(hobbyIdsByName, hobby.name, ENTITY_LABEL_HOBBY),
            frequencyPerWeek: hobby.frequencyPerWeek,
            position: index,
        })),
    );
}

async function replaceUserHobbyLinks(
    executor: DatabaseExecutor,
    userId: string,
    hobbyValues: IHobby[],
) {
    await executor.delete(userHobbies).where(eq(userHobbies.userId, userId));

    await insertUserHobbyLinks(executor, userId, hobbyValues);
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
    const searchPattern = search ? `%${escapeLikeSearchValue(search)}%` : undefined;
    // This uses a non-left-anchored ILIKE pattern, so a normal B-tree index will not help.
    // If this search becomes performance-sensitive, add pg_trgm with GIN/GiST indexes on users.name and users.email.
    const where = search
        ? or(
              sql`${users.name} ilike ${searchPattern} escape '\\'`,
              sql`${users.email} ilike ${searchPattern} escape '\\'`,
          )
        : undefined;

    if (sortOrder === undefined) {
        return db.query.users.findMany({
            where,
            ...userRecordQueryOptions,
        });
    }

    return db.query.users.findMany({
        // A created_at index can help ORDER BY, but it is usually most valuable once this endpoint is paginated.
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
    return user ? mapUser(user) : null;
}

export async function findUserByEmailWithPassword(
    email: string,
): Promise<IUserWithPassword | null> {
    const user = await findUserRecordByEmail(email);
    return user ? mapUserWithPassword(user) : null;
}

export async function createNewUser(
    name: string,
    email: string,
    passwordHash: string,
    favoriteFoods?: string[],
    hobbies?: IHobby[],
): Promise<IUser> {
    const db = await getDb();
    const dedupedFavoriteFoodNames = dedupeFavoriteFoodNames(favoriteFoods) ?? [];
    const dedupedHobbyValues = dedupeHobbiesByName(hobbies) ?? [];

    const createdUser = await db.transaction(async (tx) => {
        const [user] = await tx.insert(users).values({ name, email, passwordHash }).returning();

        if (dedupedFavoriteFoodNames.length > 0) {
            await insertUserFavoriteFoodLinks(tx, user.id, dedupedFavoriteFoodNames);
        }

        if (dedupedHobbyValues.length > 0) {
            await insertUserHobbyLinks(tx, user.id, dedupedHobbyValues);
        }

        return user;
    });

    const user = await findUserById(createdUser.id);

    if (!user) {
        throw new InternalServerError(errorMessages.failedToLoadCreatedUser(createdUser.id));
    }

    return user;
}

export async function findUsers(sortOrder?: SortOrder, search?: string): Promise<IUser[]> {
    const userRows = await findUserRecords(sortOrder, search);
    return userRows.map(mapUser);
}

export async function findUserById(id: string): Promise<IUser | null> {
    const user = await findUserRecordById(id);
    return user ? mapUser(user) : null;
}

export async function updateUserById(id: string, updates: UpdateUserInput): Promise<IUser | null> {
    const db = await getDb();
    const dedupedFavoriteFoodNames = dedupeFavoriteFoodNames(updates.favoriteFoods);
    const dedupedHobbyValues = dedupeHobbiesByName(updates.hobbies);
    let hasUpdatedUser = false;

    await db.transaction(async (tx) => {
        const [updatedUser] = await tx
            .update(users)
            .set({
                ...(updates.name !== undefined ? { name: updates.name } : {}),
                updatedAt: new Date(),
            })
            .where(eq(users.id, id))
            .returning({ id: users.id });

        if (!updatedUser) {
            return;
        }

        hasUpdatedUser = true;

        if (dedupedFavoriteFoodNames !== undefined) {
            await replaceUserFavoriteFoodLinks(tx, id, dedupedFavoriteFoodNames);
        }

        if (dedupedHobbyValues !== undefined) {
            await replaceUserHobbyLinks(tx, id, dedupedHobbyValues);
        }
    });

    if (!hasUpdatedUser) {
        return null;
    }

    return findUserById(id);
}

export async function deleteUserById(id: string): Promise<boolean> {
    const db = await getDb();
    const [deletedUser] = await db
        .delete(users)
        .where(eq(users.id, id))
        .returning({ id: users.id });

    return deletedUser !== undefined;
}
