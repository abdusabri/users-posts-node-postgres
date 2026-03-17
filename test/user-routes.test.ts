import request from 'supertest';
import { app } from '../src/app';
import { SORT_ORDER_ASC, SORT_ORDER_DESC } from '../src/constants-types';
import type { UpdateUserInput } from '../src/constants-types';
import { getDb } from '../src/db/client';
import { findPosts } from '../src/db/queries/post-queries';
import * as userQueries from '../src/db/queries/user-queries';
import { findUserById } from '../src/db/queries/user-queries';
import { favoriteFoods, hobbies } from '../src/db/schema';
import { createAuthenticatedUser, createPersistedUser } from './helpers/auth-helper';

async function updateUser({
    userId,
    token,
    payload,
    expectedStatus,
}: {
    userId: string;
    token: string;
    payload: UpdateUserInput;
    expectedStatus: number;
}) {
    return request(app)
        .patch(`/users/${userId}`)
        .set('Authorization', `Bearer ${token}`)
        .send(payload)
        .expect(expectedStatus);
}

async function deleteUser({
    userId,
    token,
    expectedStatus,
}: {
    userId: string;
    token: string;
    expectedStatus: number;
}) {
    return request(app)
        .delete(`/users/${userId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(expectedStatus);
}

describe('User routes', () => {
    describe('POST /users', () => {
        it('creates a user when payload is valid', async () => {
            const payload = {
                name: 'Jane Doe',
                email: 'jane@example.com',
                password: 'password123',
            };

            const response = await request(app).post('/users').send(payload).expect(201);

            expect(response.body).toMatchObject({
                name: payload.name,
                email: payload.email,
            });
            expect(response.body.id).toBeDefined();
            expect(response.body.passwordHash).toBeUndefined();

            const createdUser = await findUserById(response.body.id);
            expect(createdUser?.name).toBe(payload.name);
            expect(createdUser?.email).toBe(payload.email);
        });

        it('creates a user with favorite foods and hobbies', async () => {
            const payload = {
                name: 'Jane Foodie',
                email: 'jane-foodie@example.com',
                password: 'password123',
                favoriteFoods: ['Pizza', 'Pasta'],
                hobbies: [
                    {
                        name: 'Running',
                        frequencyPerWeek: 4,
                    },
                ],
            };

            const response = await request(app).post('/users').send(payload).expect(201);

            expect(response.body).toMatchObject({
                name: payload.name,
                email: payload.email,
                favoriteFoods: payload.favoriteFoods,
                hobbies: payload.hobbies,
            });

            const createdUser = await findUserById(response.body.id);
            expect(createdUser?.favoriteFoods).toEqual(payload.favoriteFoods);
            expect(createdUser?.hobbies).toMatchObject(payload.hobbies);
        });

        it('normalizes transformed fields before persisting a user', async () => {
            const payload = {
                name: '  Jane Doe  ',
                email: 'JANE@EXAMPLE.COM',
                password: 'password123',
                favoriteFoods: [' Pizza ', 'Pasta  '],
                hobbies: [
                    {
                        name: ' Running ',
                        frequencyPerWeek: 4,
                    },
                ],
            };

            const response = await request(app).post('/users').send(payload).expect(201);

            expect(response.body).toMatchObject({
                name: 'Jane Doe',
                email: 'jane@example.com',
                favoriteFoods: ['Pizza', 'Pasta'],
                hobbies: [
                    {
                        name: 'Running',
                        frequencyPerWeek: 4,
                    },
                ],
            });

            const createdUser = await findUserById(response.body.id);

            expect(createdUser?.name).toBe('Jane Doe');
            expect(createdUser?.email).toBe('jane@example.com');
            expect(createdUser?.favoriteFoods).toEqual(['Pizza', 'Pasta']);
            expect(createdUser?.hobbies).toMatchObject([
                {
                    name: 'Running',
                    frequencyPerWeek: 4,
                },
            ]);
        });

        it('deduplicates favorite foods during user creation', async () => {
            const payload = {
                name: 'Jane Duplicate Foodie',
                email: 'jane-duplicate-foodie@example.com',
                password: 'password123',
                favoriteFoods: ['Pizza', 'Pizza', 'Pasta'],
            };

            const response = await request(app).post('/users').send(payload).expect(201);

            expect(response.body.favoriteFoods).toEqual(['Pizza', 'Pasta']);

            const createdUser = await findUserById(response.body.id);
            expect(createdUser?.favoriteFoods).toEqual(['Pizza', 'Pasta']);
        });

        it('deduplicates hobbies during user creation', async () => {
            const payload = {
                name: 'Jane Duplicate Hobbyist',
                email: 'jane-duplicate-hobbyist@example.com',
                password: 'password123',
                hobbies: [
                    {
                        name: 'Running',
                        frequencyPerWeek: 4,
                    },
                    {
                        name: 'Running',
                        frequencyPerWeek: 7,
                    },
                    {
                        name: 'Reading',
                        frequencyPerWeek: 2,
                    },
                ],
            };

            const response = await request(app).post('/users').send(payload).expect(201);

            expect(response.body.hobbies).toMatchObject([
                {
                    name: 'Running',
                    frequencyPerWeek: 4,
                },
                {
                    name: 'Reading',
                    frequencyPerWeek: 2,
                },
            ]);

            const createdUser = await findUserById(response.body.id);
            expect(createdUser?.hobbies).toMatchObject([
                {
                    name: 'Running',
                    frequencyPerWeek: 4,
                },
                {
                    name: 'Reading',
                    frequencyPerWeek: 2,
                },
            ]);
        });

        it('reuses canonical favorite food and hobby rows across users', async () => {
            await createPersistedUser({
                name: 'Shared One',
                email: 'shared-one@example.com',
                favoriteFoods: ['Pizza'],
                hobbies: [{ name: 'Reading', frequencyPerWeek: 2 }],
            });
            await createPersistedUser({
                name: 'Shared Two',
                email: 'shared-two@example.com',
                favoriteFoods: ['Pizza'],
                hobbies: [{ name: 'Reading', frequencyPerWeek: 5 }],
            });

            const db = await getDb();
            const favoriteFoodRows = await db.select().from(favoriteFoods);
            const hobbyRows = await db.select().from(hobbies);

            expect(favoriteFoodRows).toHaveLength(1);
            expect(favoriteFoodRows[0]?.name).toBe('Pizza');
            expect(hobbyRows).toHaveLength(1);
            expect(hobbyRows[0]?.name).toBe('Reading');
        });

        it('returns validation errors for missing name', async () => {
            const response = await request(app)
                .post('/users')
                .send({ email: 'missing-name@example.com', password: 'password123' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.name');
        });

        it('returns validation errors for missing email', async () => {
            const response = await request(app)
                .post('/users')
                .send({ name: 'Missing Email', password: 'password123' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.email');
        });

        it('returns validation errors for missing password', async () => {
            const response = await request(app)
                .post('/users')
                .send({ name: 'Missing Password', email: 'missing-password@example.com' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.password');
        });

        it('returns validation errors for missing name when payload is empty', async () => {
            const response = await request(app).post('/users').send({}).expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.name');
        });

        it('rejects names shorter than 3 characters', async () => {
            const response = await request(app)
                .post('/users')
                .send({ name: 'Jo', email: 'short-name@example.com', password: 'password123' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.name');
        });

        it('rejects names longer than 100 characters', async () => {
            const longName = 'A'.repeat(101);
            const response = await request(app)
                .post('/users')
                .send({ name: longName, email: 'long-name@example.com', password: 'password123' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.name');
        });

        it('returns validation errors for invalid email format', async () => {
            const response = await request(app)
                .post('/users')
                .send({ name: 'Invalid Email', email: 'invalid', password: 'password123' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.email');
        });

        it('rejects duplicate email addresses', async () => {
            const payload = {
                name: 'Jane Doe',
                email: 'duplicate@example.com',
                password: 'password123',
            };
            await createPersistedUser({ name: payload.name, email: payload.email });

            const response = await request(app).post('/users').send(payload).expect(409);

            expect(response.body.error).toBe('Email already exists');
        });
    });

    describe('GET /users', () => {
        it('returns an empty array when no users exist', async () => {
            const response = await request(app).get('/users').expect(200);
            expect(response.body).toEqual([]);
        });

        it('returns persisted users', async () => {
            const [firstUser, secondUser] = await Promise.all([
                createPersistedUser({ name: 'Alpha', email: 'alpha@example.com' }),
                createPersistedUser({ name: 'Beta', email: 'beta@example.com' }),
            ]);

            const response = await request(app).get('/users').expect(200);

            expect(response.body).toHaveLength(2);
            const names = response.body.map((user: { name: string }) => user.name);
            const emails = response.body.map((user: { email: string }) => user.email);
            const ids = response.body.map((user: { id: string }) => user.id);
            expect(names).toEqual(expect.arrayContaining([firstUser.name, secondUser.name]));
            expect(emails).toEqual(expect.arrayContaining([firstUser.email, secondUser.email]));
            expect(ids).toEqual(expect.arrayContaining([firstUser.id, secondUser.id]));
        });

        it('sorts users by creation date ascending', async () => {
            const firstUser = await createPersistedUser({
                name: 'Older',
                email: 'older@example.com',
            });
            const secondUser = await createPersistedUser({
                name: 'Newer',
                email: 'newer@example.com',
            });

            const response = await request(app).get(`/users?created=${SORT_ORDER_ASC}`).expect(200);

            expect(response.body[0].id).toBe(firstUser.id);
            expect(response.body[1].id).toBe(secondUser.id);
            expect(response.body[0].name).toBe(firstUser.name);
            expect(response.body[1].name).toBe(secondUser.name);
            expect(response.body[0].email).toBe(firstUser.email);
            expect(response.body[1].email).toBe(secondUser.email);
            const firstCreated = new Date(response.body[0].createdAt).getTime();
            const secondCreated = new Date(response.body[1].createdAt).getTime();
            expect(firstCreated).toBeLessThanOrEqual(secondCreated);
        });

        it('sorts users by creation date descending', async () => {
            const firstUser = await createPersistedUser({
                name: 'Older',
                email: 'older@example.com',
            });
            const secondUser = await createPersistedUser({
                name: 'Newer',
                email: 'newer@example.com',
            });

            const response = await request(app)
                .get(`/users?created=${SORT_ORDER_DESC}`)
                .expect(200);

            expect(response.body[0].id).toBe(secondUser.id);
            expect(response.body[1].id).toBe(firstUser.id);
            expect(response.body[0].name).toBe(secondUser.name);
            expect(response.body[1].name).toBe(firstUser.name);
            expect(response.body[0].email).toBe(secondUser.email);
            expect(response.body[1].email).toBe(firstUser.email);
            const firstCreated = new Date(response.body[0].createdAt).getTime();
            const secondCreated = new Date(response.body[1].createdAt).getTime();
            expect(firstCreated).toBeGreaterThanOrEqual(secondCreated);
        });

        it('treats percent and underscore as literal search characters', async () => {
            const [literalPercentUser, literalUnderscoreUser] = await Promise.all([
                createPersistedUser({
                    name: '100% Real',
                    email: 'real@example.com',
                }),
                createPersistedUser({
                    name: 'A_B',
                    email: 'underscore@example.com',
                }),
            ]);
            await createPersistedUser({
                name: 'ACB',
                email: 'wildcard-decoy@example.com',
            });

            const percentResponse = await request(app).get('/users?search=%').expect(200);
            const underscoreResponse = await request(app).get('/users?search=A_B').expect(200);

            expect(percentResponse.body).toHaveLength(1);
            expect(percentResponse.body[0].id).toBe(literalPercentUser.id);
            expect(percentResponse.body[0].name).toBe(literalPercentUser.name);

            expect(underscoreResponse.body).toHaveLength(1);
            expect(underscoreResponse.body[0].id).toBe(literalUnderscoreUser.id);
            expect(underscoreResponse.body[0].name).toBe(literalUnderscoreUser.name);
        });
    });

    describe('GET /users/:id', () => {
        it('returns a user by id', async () => {
            const user = await createPersistedUser({ name: 'Lookup', email: 'lookup@example.com' });

            const response = await request(app).get(`/users/${user.id}`).expect(200);

            expect(response.body.id).toBe(user.id);
            expect(response.body.email).toBe(user.email);
        });

        it('returns 404 for non-existent user', async () => {
            const missingId = '01958879-e6d1-7c8b-a89f-a8f8c3d8a002';

            const response = await request(app).get(`/users/${missingId}`).expect(404);

            expect(response.body.error).toBe('User not found');
        });

        it('rejects invalid object id formats', async () => {
            const response = await request(app).get('/users/not-a-valid-id').expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('params.id');
        });
    });

    describe('PATCH /users/:id', () => {
        it('updates the authenticated user', async () => {
            const { token, userId } = await createAuthenticatedUser({
                name: 'Self',
                email: 'self@example.com',
            });

            const response = await updateUser({
                userId,
                token,
                payload: { name: 'Updated Self' },
                expectedStatus: 200,
            });

            expect(response.body.name).toBe('Updated Self');
        });

        it('updates the authenticated user favorite foods and hobbies', async () => {
            const { token, userId } = await createAuthenticatedUser({
                name: 'Profile Update',
                email: 'profile-update@example.com',
            });
            const payload = {
                favoriteFoods: ['Sushi', 'Tacos'],
                hobbies: [
                    {
                        name: 'Cycling',
                        frequencyPerWeek: 3,
                    },
                    {
                        name: 'Reading',
                        frequencyPerWeek: 7,
                    },
                ],
            };

            const response = await updateUser({
                userId,
                token,
                payload,
                expectedStatus: 200,
            });

            expect(response.body.favoriteFoods).toEqual(payload.favoriteFoods);
            expect(response.body.hobbies).toMatchObject(payload.hobbies);

            const updatedUser = await findUserById(userId);
            expect(updatedUser?.favoriteFoods).toEqual(payload.favoriteFoods);
            expect(updatedUser?.hobbies).toMatchObject(payload.hobbies);
        });

        it('deduplicates favorite foods during user updates', async () => {
            const { token, userId } = await createAuthenticatedUser({
                name: 'Profile Duplicate Update',
                email: 'profile-duplicate-update@example.com',
            });

            const response = await updateUser({
                userId,
                token,
                payload: { favoriteFoods: ['Sushi', 'Sushi', 'Tacos'] },
                expectedStatus: 200,
            });

            expect(response.body.favoriteFoods).toEqual(['Sushi', 'Tacos']);

            const updatedUser = await findUserById(userId);
            expect(updatedUser?.favoriteFoods).toEqual(['Sushi', 'Tacos']);
        });

        it('deduplicates hobbies during user updates', async () => {
            const { token, userId } = await createAuthenticatedUser({
                name: 'Profile Duplicate Hobby Update',
                email: 'profile-duplicate-hobby-update@example.com',
            });

            const response = await updateUser({
                userId,
                token,
                payload: {
                    hobbies: [
                        {
                            name: 'Cycling',
                            frequencyPerWeek: 3,
                        },
                        {
                            name: 'Cycling',
                            frequencyPerWeek: 5,
                        },
                        {
                            name: 'Reading',
                            frequencyPerWeek: 7,
                        },
                    ],
                },
                expectedStatus: 200,
            });

            expect(response.body.hobbies).toMatchObject([
                {
                    name: 'Cycling',
                    frequencyPerWeek: 3,
                },
                {
                    name: 'Reading',
                    frequencyPerWeek: 7,
                },
            ]);

            const updatedUser = await findUserById(userId);
            expect(updatedUser?.hobbies).toMatchObject([
                {
                    name: 'Cycling',
                    frequencyPerWeek: 3,
                },
                {
                    name: 'Reading',
                    frequencyPerWeek: 7,
                },
            ]);
        });

        it('rejects patch requests with no update fields', async () => {
            const { token, userId } = await createAuthenticatedUser({
                name: 'Empty Patch',
                email: 'empty-patch@example.com',
            });

            const response = await updateUser({
                userId,
                token,
                payload: {},
                expectedStatus: 400,
            });

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body');
        });

        it('returns 401 when updating without authentication', async () => {
            const user = await createPersistedUser({
                name: 'No Auth',
                email: 'no-auth@example.com',
            });

            const response = await request(app)
                .patch(`/users/${user.id}`)
                .send({ name: 'Blocked' })
                .expect(401);

            expect(response.body.error).toBe('Authentication required');
        });

        it('returns 403 when updating another user', async () => {
            const targetUser = await createPersistedUser({
                name: 'Target User',
                email: 'target-user@example.com',
            });
            const { token } = await createAuthenticatedUser({
                name: 'Actor User',
                email: 'actor-user@example.com',
            });

            const response = await updateUser({
                userId: targetUser.id,
                token,
                payload: { name: 'Nope' },
                expectedStatus: 403,
            });

            expect(response.body.error).toBe('You can only update your own account');
        });

        it('returns 404 when the user disappears before the update is applied', async () => {
            const { token, userId } = await createAuthenticatedUser({
                name: 'Concurrent Update User',
                email: 'concurrent-update-user@example.com',
            });

            const updateUserByIdSpy = jest
                .spyOn(userQueries, 'updateUserById')
                .mockResolvedValueOnce(null);

            try {
                const response = await updateUser({
                    userId,
                    token,
                    payload: { name: 'Updated Concurrent User' },
                    expectedStatus: 404,
                });

                expect(response.body.error).toBe('User not found');
            } finally {
                updateUserByIdSpy.mockRestore();
            }
        });
    });

    describe('DELETE /users/:id', () => {
        it('deletes the authenticated user', async () => {
            const { token, userId } = await createAuthenticatedUser({
                name: 'Delete Me',
                email: 'delete-me@example.com',
            });

            await deleteUser({ userId, token, expectedStatus: 204 });

            await request(app).get(`/users/${userId}`).expect(404);
        });

        it('returns 404 when the user disappears before the delete is applied', async () => {
            const { token, userId } = await createAuthenticatedUser({
                name: 'Concurrent Delete User',
                email: 'concurrent-delete-user@example.com',
            });

            const deleteUserByIdSpy = jest
                .spyOn(userQueries, 'deleteUserById')
                .mockResolvedValueOnce(false);

            try {
                const response = await deleteUser({ userId, token, expectedStatus: 404 });

                expect(response.body.error).toBe('User not found');
            } finally {
                deleteUserByIdSpy.mockRestore();
            }
        });

        it('deletes posts authored by the deleted user and keeps unrelated posts', async () => {
            const { token: deletedUserToken, userId: deletedUserId } =
                await createAuthenticatedUser({
                    name: 'Cascade User',
                    email: 'cascade-user@example.com',
                });
            const { token: otherUserToken, userId: otherUserId } = await createAuthenticatedUser({
                name: 'Other User',
                email: 'other-user@example.com',
            });

            await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${deletedUserToken}`)
                .send({ title: 'Cascade Post', content: 'Owned by deleted user' })
                .expect(201);

            await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${otherUserToken}`)
                .send({ title: 'Kept Post', content: 'Owned by other user' })
                .expect(201);

            await request(app)
                .delete(`/users/${deletedUserId}`)
                .set('Authorization', `Bearer ${deletedUserToken}`)
                .expect(204);

            const remainingPosts = await findPosts();

            expect(remainingPosts).toHaveLength(1);
            expect(remainingPosts[0].title).toBe('Kept Post');
            expect(`${remainingPosts[0].author}`).toBe(otherUserId);
        });

        it('returns 401 when deleting without authentication', async () => {
            const user = await createPersistedUser({
                name: 'Delete No Auth',
                email: 'delete-no-auth@example.com',
            });

            const response = await request(app).delete(`/users/${user.id}`).expect(401);

            expect(response.body.error).toBe('Authentication required');
        });

        it('returns 403 when deleting another user', async () => {
            const targetUser = await createPersistedUser({
                name: 'Delete Target',
                email: 'delete-target@example.com',
            });
            const { token } = await createAuthenticatedUser({
                name: 'Delete Actor',
                email: 'delete-actor@example.com',
            });

            const response = await request(app)
                .delete(`/users/${targetUser.id}`)
                .set('Authorization', `Bearer ${token}`)
                .expect(403);

            expect(response.body.error).toBe('You can only delete your own account');
        });
    });
});
