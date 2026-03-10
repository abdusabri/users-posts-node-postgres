import request from 'supertest';
import { app } from '../src/app';
import { SORT_ORDER_ASC, SORT_ORDER_DESC } from '../src/constants-types/sort-order';
import { createNewUser, findUserById } from '../src/db/queries/user-queries';

describe('User routes', () => {
    describe('POST /users', () => {
        it('creates a user when payload is valid', async () => {
            const payload = { name: 'Jane Doe', email: 'jane@example.com' };

            const response = await request(app).post('/users').send(payload).expect(201);

            expect(response.body).toMatchObject({
                name: payload.name,
                email: payload.email,
            });
            expect(response.body.id).toBeDefined();

            const createdUser = await findUserById(response.body.id);
            expect(createdUser?.name).toBe(payload.name);
            expect(createdUser?.email).toBe(payload.email);
        });

        it('creates a user with favorite foods and hobbies', async () => {
            const payload = {
                name: 'Jane Foodie',
                email: 'jane-foodie@example.com',
                favoriteFoods: ['Pizza', 'Pasta'],
                hobbies: [
                    {
                        name: 'Running',
                        frequencyPerWeek: 4,
                    },
                ],
            };

            const response = await request(app).post('/users').send(payload).expect(201);

            expect(response.body).toMatchObject(payload);

            const createdUser = await findUserById(response.body.id);
            expect(createdUser?.favoriteFoods).toEqual(payload.favoriteFoods);
            expect(createdUser?.hobbies).toMatchObject(payload.hobbies);
        });

        it('returns validation errors for missing name', async () => {
            const response = await request(app)
                .post('/users')
                .send({ email: 'missing-name@example.com' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.name');
        });

        it('returns validation errors for missing email', async () => {
            const response = await request(app)
                .post('/users')
                .send({ name: 'Missing Email' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.email');
        });

        it('returns validation errors for missing name when payload is empty', async () => {
            const response = await request(app).post('/users').send({}).expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.name');
        });

        it('rejects names shorter than 3 characters', async () => {
            const response = await request(app)
                .post('/users')
                .send({ name: 'Jo', email: 'short-name@example.com' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.name');
        });

        it('rejects names longer than 100 characters', async () => {
            const longName = 'A'.repeat(101);
            const response = await request(app)
                .post('/users')
                .send({ name: longName, email: 'long-name@example.com' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.name');
        });

        it('returns validation errors for invalid email format', async () => {
            const response = await request(app)
                .post('/users')
                .send({ name: 'Invalid Email', email: 'invalid' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.email');
        });

        it('rejects duplicate email addresses', async () => {
            const payload = { name: 'Jane Doe', email: 'duplicate@example.com' };
            await createNewUser(payload.name, payload.email);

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
                createNewUser('Alpha', 'alpha@example.com'),
                createNewUser('Beta', 'beta@example.com'),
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
            const firstUser = await createNewUser('Older', 'older@example.com');
            const secondUser = await createNewUser('Newer', 'newer@example.com');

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
            const firstUser = await createNewUser('Older', 'older@example.com');
            const secondUser = await createNewUser('Newer', 'newer@example.com');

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
    });

    describe('GET /users/:id', () => {
        it('returns a user by id', async () => {
            const user = await createNewUser('Lookup', 'lookup@example.com');

            const response = await request(app).get(`/users/${user.id}`).expect(200);

            expect(response.body.id).toBe(user.id);
            expect(response.body.email).toBe(user.email);
        });

        it('returns 404 for non-existent user', async () => {
            const missingId = '64d2c4a2f2ad3e5b8c1a0001';

            const response = await request(app).get(`/users/${missingId}`).expect(404);

            expect(response.body.error).toBe('User not found');
        });

        it('rejects invalid object id formats', async () => {
            const response = await request(app).get('/users/not-a-valid-id').expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('params.id');
        });
    });
});
