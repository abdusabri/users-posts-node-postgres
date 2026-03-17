import request from 'supertest';
import { app } from '../src/app';
import * as postQueries from '../src/db/queries/post-queries';
import { findPostById } from '../src/db/queries/post-queries';
import { findUserById } from '../src/db/queries/user-queries';
import { createAuthenticatedUser, createPersistedUser } from './helpers/auth-helper';

describe('Post routes', () => {
    describe('POST /posts', () => {
        it('creates a post when payload is valid', async () => {
            const author = await createPersistedUser({
                name: 'Poster',
                email: 'poster@example.com',
            });
            const loginResponse = await request(app)
                .post('/auth/login')
                .send({ email: 'poster@example.com', password: 'password123' })
                .expect(200);
            const payload = {
                title: 'First Post',
                content: 'This is the first post',
            };

            const response = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${loginResponse.body.token}`)
                .send(payload)
                .expect(201);

            expect(response.body).toMatchObject({
                title: payload.title,
                content: payload.content,
                author: author.id,
            });

            const updatedAuthor = await findUserById(author.id);
            expect(updatedAuthor?.posts?.length).toBe(1);
            expect(updatedAuthor?.posts?.[0].title).toBe(payload.title);
        });

        it('returns 401 when creating a post without authentication', async () => {
            const response = await request(app)
                .post('/posts')
                .send({ title: 'Blocked Post', content: 'Missing token' })
                .expect(401);

            expect(response.body.error).toBe('Authentication required');
        });

        it('returns validation errors for missing title', async () => {
            await createPersistedUser({ name: 'Poster', email: 'missing-title@example.com' });
            const loginResponse = await request(app)
                .post('/auth/login')
                .send({ email: 'missing-title@example.com', password: 'password123' })
                .expect(200);

            const response = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${loginResponse.body.token}`)
                .send({ content: 'No title' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.title');
        });

        it('returns validation errors for missing content', async () => {
            await createPersistedUser({ name: 'Poster', email: 'missing-content@example.com' });
            const loginResponse = await request(app)
                .post('/auth/login')
                .send({ email: 'missing-content@example.com', password: 'password123' })
                .expect(200);

            const response = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${loginResponse.body.token}`)
                .send({ title: 'No Content' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.content');
        });

        it('ignores any client-provided author id and uses the authenticated user', async () => {
            const author = await createPersistedUser({
                name: 'Poster',
                email: 'author-id@example.com',
            });
            const loginResponse = await request(app)
                .post('/auth/login')
                .send({ email: 'author-id@example.com', password: 'password123' })
                .expect(200);

            const response = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${loginResponse.body.token}`)
                .send({ title: 'Bad Author', content: 'Invalid ID', authorId: 'not-an-id' })
                .expect(201);

            expect(response.body.author).toBe(author.id);
        });

        it('returns 404 when author does not exist', async () => {
            await request(app)
                .post('/users')
                .send({
                    name: 'Ghost Poster',
                    email: 'ghost-poster@example.com',
                    password: 'password123',
                })
                .expect(201);

            const loginResponse = await request(app)
                .post('/auth/login')
                .send({ email: 'ghost-poster@example.com', password: 'password123' })
                .expect(200);

            const usersResponse = await request(app).get('/users').expect(200);
            const ghostUser = usersResponse.body.find(
                (user: { email: string; id: string }) => user.email === 'ghost-poster@example.com',
            );

            await request(app)
                .delete(`/users/${ghostUser.id}`)
                .set('Authorization', `Bearer ${loginResponse.body.token}`)
                .expect(204);

            const response = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${loginResponse.body.token}`)
                .send({ title: 'Missing Author', content: 'No user' })
                .expect(404);

            expect(response.body.error).toBe('Author not found');
        });

        it('rejects duplicate post titles', async () => {
            await createPersistedUser({ name: 'Poster', email: 'duplicate-title@example.com' });
            const loginResponse = await request(app)
                .post('/auth/login')
                .send({ email: 'duplicate-title@example.com', password: 'password123' })
                .expect(200);
            const payload = {
                title: 'Unique Title',
                content: 'Duplicate attempt',
            };

            await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${loginResponse.body.token}`)
                .send(payload)
                .expect(201);

            const response = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${loginResponse.body.token}`)
                .send(payload)
                .expect(409);

            expect(response.body.error).toBe('Post title already exists');
        });
    });

    describe('GET /posts', () => {
        it('returns an empty array when no posts exist', async () => {
            const response = await request(app).get('/posts').expect(200);

            expect(response.body).toEqual([]);
        });

        it('returns persisted posts', async () => {
            await createPersistedUser({ name: 'Poster One', email: 'poster-one@example.com' });
            await createPersistedUser({ name: 'Poster Two', email: 'poster-two@example.com' });
            const firstLogin = await request(app)
                .post('/auth/login')
                .send({ email: 'poster-one@example.com', password: 'password123' })
                .expect(200);
            const secondLogin = await request(app)
                .post('/auth/login')
                .send({ email: 'poster-two@example.com', password: 'password123' })
                .expect(200);

            await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${firstLogin.body.token}`)
                .send({
                    title: 'First Persisted Post',
                    content: 'First content',
                })
                .expect(201);

            await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${secondLogin.body.token}`)
                .send({
                    title: 'Second Persisted Post',
                    content: 'Second content',
                })
                .expect(201);

            const response = await request(app).get('/posts').expect(200);

            expect(response.body).toHaveLength(2);
            const titles = response.body.map((post: { title: string }) => post.title);
            expect(titles).toEqual(
                expect.arrayContaining(['First Persisted Post', 'Second Persisted Post']),
            );
        });
    });

    describe('GET /posts/:id', () => {
        it('returns a post by id', async () => {
            await createPersistedUser({
                name: 'Lookup Poster',
                email: 'lookup-poster@example.com',
            });
            const loginResponse = await request(app)
                .post('/auth/login')
                .send({ email: 'lookup-poster@example.com', password: 'password123' })
                .expect(200);
            const createResponse = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${loginResponse.body.token}`)
                .send({
                    title: 'Lookup Post',
                    content: 'Lookup content',
                })
                .expect(201);

            const response = await request(app).get(`/posts/${createResponse.body.id}`).expect(200);

            expect(response.body).toMatchObject({
                id: createResponse.body.id,
                title: 'Lookup Post',
                content: 'Lookup content',
                author: createResponse.body.author,
            });
        });

        it('returns 404 for non-existent post', async () => {
            const missingId = '01958879-e6d1-7c8b-a89f-a8f8c3d8a001';

            const response = await request(app).get(`/posts/${missingId}`).expect(404);

            expect(response.body.error).toBe('Post not found');
        });

        it('rejects invalid object id formats', async () => {
            const response = await request(app).get('/posts/not-a-valid-id').expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('params.id');
        });
    });

    describe('PUT /posts/:id', () => {
        it('updates a post when requested by its author', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Update Poster',
                email: 'update-poster@example.com',
            });

            const createResponse = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${token}`)
                .send({ title: 'Original Post', content: 'Original content' })
                .expect(201);

            const response = await request(app)
                .put(`/posts/${createResponse.body.id}`)
                .set('Authorization', `Bearer ${token}`)
                .send({ title: 'Updated Post', content: 'Updated content' })
                .expect(200);

            expect(response.body).toMatchObject({
                id: createResponse.body.id,
                title: 'Updated Post',
                content: 'Updated content',
                author: createResponse.body.author,
            });

            const updatedPost = await findPostById(createResponse.body.id);
            expect(updatedPost?.title).toBe('Updated Post');
            expect(updatedPost?.content).toBe('Updated content');
        });

        it('returns 401 when updating a post without authentication', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Protected Update',
                email: 'protected-update@example.com',
            });

            const createResponse = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${token}`)
                .send({ title: 'Locked Post', content: 'Protected content' })
                .expect(201);

            const response = await request(app)
                .put(`/posts/${createResponse.body.id}`)
                .send({ title: 'No Token', content: 'Blocked update' })
                .expect(401);

            expect(response.body.error).toBe('Authentication required');
        });

        it("returns 403 when updating another user's post", async () => {
            const { token: ownerToken } = await createAuthenticatedUser({
                name: 'Post Owner',
                email: 'post-owner@example.com',
            });
            const { token: actorToken } = await createAuthenticatedUser({
                name: 'Post Actor',
                email: 'post-actor@example.com',
            });

            const createResponse = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${ownerToken}`)
                .send({ title: 'Owner Only Post', content: 'Not editable by others' })
                .expect(201);

            const response = await request(app)
                .put(`/posts/${createResponse.body.id}`)
                .set('Authorization', `Bearer ${actorToken}`)
                .send({ title: 'Hijacked Title', content: 'Hijacked content' })
                .expect(403);

            expect(response.body.error).toBe('You can only update your own posts');
        });

        it('returns 409 when updating a post to a duplicate title', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Duplicate Updater',
                email: 'duplicate-updater@example.com',
            });

            await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${token}`)
                .send({ title: 'Existing Title', content: 'Existing content' })
                .expect(201);

            const createResponse = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${token}`)
                .send({ title: 'Second Title', content: 'Second content' })
                .expect(201);

            const response = await request(app)
                .put(`/posts/${createResponse.body.id}`)
                .set('Authorization', `Bearer ${token}`)
                .send({ title: 'Existing Title', content: 'Updated duplicate content' })
                .expect(409);

            expect(response.body.error).toBe('Post title already exists');
        });

        it('returns validation errors for missing content on update', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Validation Poster',
                email: 'validation-poster@example.com',
            });

            const createResponse = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${token}`)
                .send({ title: 'Validation Post', content: 'Validation content' })
                .expect(201);

            const response = await request(app)
                .put(`/posts/${createResponse.body.id}`)
                .set('Authorization', `Bearer ${token}`)
                .send({ title: 'Validation Post Updated' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.content');
        });

        it('returns 404 when the post disappears before the update is applied', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Concurrent Update Poster',
                email: 'concurrent-update-poster@example.com',
            });

            const createResponse = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${token}`)
                .send({ title: 'Concurrent Post', content: 'Concurrent content' })
                .expect(201);

            const updatePostByIdSpy = jest
                .spyOn(postQueries, 'updatePostById')
                .mockResolvedValueOnce(null);

            try {
                const response = await request(app)
                    .put(`/posts/${createResponse.body.id}`)
                    .set('Authorization', `Bearer ${token}`)
                    .send({ title: 'Concurrent Post Updated', content: 'Updated content' })
                    .expect(404);

                expect(response.body.error).toBe('Post not found');
            } finally {
                updatePostByIdSpy.mockRestore();
            }
        });
    });

    describe('DELETE /posts/:id', () => {
        it('deletes a post when requested by its author', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Delete Poster',
                email: 'delete-poster@example.com',
            });

            const createResponse = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${token}`)
                .send({ title: 'Delete Post', content: 'Delete content' })
                .expect(201);

            await request(app)
                .delete(`/posts/${createResponse.body.id}`)
                .set('Authorization', `Bearer ${token}`)
                .expect(204);

            const deletedPost = await findPostById(createResponse.body.id);
            expect(deletedPost).toBeNull();
        });

        it('returns 404 when the post disappears before the delete is applied', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Concurrent Delete Poster',
                email: 'concurrent-delete-poster@example.com',
            });

            const createResponse = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${token}`)
                .send({ title: 'Delete Concurrent Post', content: 'Delete concurrent content' })
                .expect(201);

            const deletePostByIdSpy = jest
                .spyOn(postQueries, 'deletePostById')
                .mockResolvedValueOnce(false);

            try {
                const response = await request(app)
                    .delete(`/posts/${createResponse.body.id}`)
                    .set('Authorization', `Bearer ${token}`)
                    .expect(404);

                expect(response.body.error).toBe('Post not found');
            } finally {
                deletePostByIdSpy.mockRestore();
            }
        });

        it('returns 401 when deleting a post without authentication', async () => {
            const owner = await createPersistedUser({
                name: 'Delete Missing Auth',
                email: 'delete-missing-auth@example.com',
            });
            const loginResponse = await request(app)
                .post('/auth/login')
                .send({ email: 'delete-missing-auth@example.com', password: 'password123' })
                .expect(200);
            const createResponse = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${loginResponse.body.token}`)
                .send({ title: 'Protected Delete', content: 'Delete me later' })
                .expect(201);

            const response = await request(app)
                .delete(`/posts/${createResponse.body.id}`)
                .expect(401);

            expect(response.body.error).toBe('Authentication required');
            expect(owner.id).toBeDefined();
        });

        it("returns 403 when deleting another user's post", async () => {
            const { token: ownerToken } = await createAuthenticatedUser({
                name: 'Owner Poster',
                email: 'owner-poster@example.com',
            });
            const { token: actorToken } = await createAuthenticatedUser({
                name: 'Other Poster',
                email: 'other-poster@example.com',
            });

            const createResponse = await request(app)
                .post('/posts')
                .set('Authorization', `Bearer ${ownerToken}`)
                .send({ title: 'Owned Post', content: 'Not yours' })
                .expect(201);

            const response = await request(app)
                .delete(`/posts/${createResponse.body.id}`)
                .set('Authorization', `Bearer ${actorToken}`)
                .expect(403);

            expect(response.body.error).toBe('You can only delete your own posts');
        });
    });
});
