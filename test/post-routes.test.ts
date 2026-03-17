import request from 'supertest';
import { app } from '../src/app';
import * as postQueries from '../src/db/queries/post-queries';
import { findPostById } from '../src/db/queries/post-queries';
import { findUserById } from '../src/db/queries/user-queries';
import { createAuthenticatedUser } from './helpers/auth-helper';

type CreatePostPayload = {
    title?: string;
    content?: string;
    authorId?: string;
};

type UpdatePostPayload = {
    title?: string;
    content?: string;
};

async function createPost({
    token,
    payload,
    expectedStatus = 201,
}: {
    token: string;
    payload: CreatePostPayload;
    expectedStatus?: number;
}) {
    return request(app)
        .post('/posts')
        .set('Authorization', `Bearer ${token}`)
        .send(payload)
        .expect(expectedStatus);
}

async function updatePost({
    postId,
    token,
    payload,
    expectedStatus,
}: {
    postId: string;
    token: string;
    payload: UpdatePostPayload;
    expectedStatus: number;
}) {
    return request(app)
        .put(`/posts/${postId}`)
        .set('Authorization', `Bearer ${token}`)
        .send(payload)
        .expect(expectedStatus);
}

async function deletePost({
    postId,
    token,
    expectedStatus,
}: {
    postId: string;
    token: string;
    expectedStatus: number;
}) {
    return request(app)
        .delete(`/posts/${postId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(expectedStatus);
}

describe('Post routes', () => {
    describe('POST /posts', () => {
        it('creates a post when payload is valid', async () => {
            const { userId, token } = await createAuthenticatedUser({
                name: 'Poster',
                email: 'poster@example.com',
            });
            const payload = {
                title: 'First Post',
                content: 'This is the first post',
            };

            const response = await createPost({ token, payload });

            expect(response.body).toMatchObject({
                title: payload.title,
                content: payload.content,
                author: userId,
            });

            const updatedAuthor = await findUserById(userId);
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
            const { token } = await createAuthenticatedUser({
                name: 'Poster',
                email: 'missing-title@example.com',
            });

            const response = await createPost({
                token,
                payload: { content: 'No title' },
                expectedStatus: 400,
            });

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.title');
        });

        it('returns validation errors for missing content', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Poster',
                email: 'missing-content@example.com',
            });

            const response = await createPost({
                token,
                payload: { title: 'No Content' },
                expectedStatus: 400,
            });

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.content');
        });

        it('ignores any client-provided author id and uses the authenticated user', async () => {
            const { userId, token } = await createAuthenticatedUser({
                name: 'Poster',
                email: 'author-id@example.com',
            });

            const response = await createPost({
                token,
                payload: { title: 'Bad Author', content: 'Invalid ID', authorId: 'not-an-id' },
            });

            expect(response.body.author).toBe(userId);
        });

        it('returns 404 when author does not exist', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Ghost Poster',
                email: 'ghost-poster@example.com',
            });

            const usersResponse = await request(app).get('/users').expect(200);
            const ghostUser = usersResponse.body.find(
                (user: { email: string; id: string }) => user.email === 'ghost-poster@example.com',
            );

            await request(app)
                .delete(`/users/${ghostUser.id}`)
                .set('Authorization', `Bearer ${token}`)
                .expect(204);

            const response = await createPost({
                token,
                payload: { title: 'Missing Author', content: 'No user' },
                expectedStatus: 404,
            });

            expect(response.body.error).toBe('Author not found');
        });

        it('rejects duplicate post titles', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Poster',
                email: 'duplicate-title@example.com',
            });
            const payload = {
                title: 'Unique Title',
                content: 'Duplicate attempt',
            };

            await createPost({ token, payload });

            const response = await createPost({ token, payload, expectedStatus: 409 });

            expect(response.body.error).toBe('Post title already exists');
        });
    });

    describe('GET /posts', () => {
        it('returns an empty array when no posts exist', async () => {
            const response = await request(app).get('/posts').expect(200);

            expect(response.body).toEqual([]);
        });

        it('returns persisted posts', async () => {
            const { token: firstToken } = await createAuthenticatedUser({
                name: 'Poster One',
                email: 'poster-one@example.com',
            });
            const { token: secondToken } = await createAuthenticatedUser({
                name: 'Poster Two',
                email: 'poster-two@example.com',
            });

            await createPost({
                token: firstToken,
                payload: {
                    title: 'First Persisted Post',
                    content: 'First content',
                },
            });

            await createPost({
                token: secondToken,
                payload: {
                    title: 'Second Persisted Post',
                    content: 'Second content',
                },
            });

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
            const { token } = await createAuthenticatedUser({
                name: 'Lookup Poster',
                email: 'lookup-poster@example.com',
            });
            const createResponse = await createPost({
                token,
                payload: {
                    title: 'Lookup Post',
                    content: 'Lookup content',
                },
            });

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

            const createResponse = await createPost({
                token,
                payload: { title: 'Original Post', content: 'Original content' },
            });

            const response = await updatePost({
                postId: createResponse.body.id,
                token,
                payload: { title: 'Updated Post', content: 'Updated content' },
                expectedStatus: 200,
            });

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

            const createResponse = await createPost({
                token,
                payload: { title: 'Locked Post', content: 'Protected content' },
            });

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

            const createResponse = await createPost({
                token: ownerToken,
                payload: { title: 'Owner Only Post', content: 'Not editable by others' },
            });

            const response = await updatePost({
                postId: createResponse.body.id,
                token: actorToken,
                payload: { title: 'Hijacked Title', content: 'Hijacked content' },
                expectedStatus: 403,
            });

            expect(response.body.error).toBe('You can only update your own posts');
        });

        it('returns 409 when updating a post to a duplicate title', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Duplicate Updater',
                email: 'duplicate-updater@example.com',
            });

            await createPost({
                token,
                payload: { title: 'Existing Title', content: 'Existing content' },
            });

            const createResponse = await createPost({
                token,
                payload: { title: 'Second Title', content: 'Second content' },
            });

            const response = await updatePost({
                postId: createResponse.body.id,
                token,
                payload: { title: 'Existing Title', content: 'Updated duplicate content' },
                expectedStatus: 409,
            });

            expect(response.body.error).toBe('Post title already exists');
        });

        it('returns validation errors for missing content on update', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Validation Poster',
                email: 'validation-poster@example.com',
            });

            const createResponse = await createPost({
                token,
                payload: { title: 'Validation Post', content: 'Validation content' },
            });

            const response = await updatePost({
                postId: createResponse.body.id,
                token,
                payload: { title: 'Validation Post Updated' },
                expectedStatus: 400,
            });

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.content');
        });

        it('returns 404 when the post disappears before the update is applied', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Concurrent Update Poster',
                email: 'concurrent-update-poster@example.com',
            });

            const createResponse = await createPost({
                token,
                payload: { title: 'Concurrent Post', content: 'Concurrent content' },
            });

            const updatePostByIdSpy = jest
                .spyOn(postQueries, 'updatePostById')
                .mockResolvedValueOnce(null);

            try {
                const response = await updatePost({
                    postId: createResponse.body.id,
                    token,
                    payload: { title: 'Concurrent Post Updated', content: 'Updated content' },
                    expectedStatus: 404,
                });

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

            const createResponse = await createPost({
                token,
                payload: { title: 'Delete Post', content: 'Delete content' },
            });

            await deletePost({ postId: createResponse.body.id, token, expectedStatus: 204 });

            const deletedPost = await findPostById(createResponse.body.id);
            expect(deletedPost).toBeNull();
        });

        it('returns 404 when the post disappears before the delete is applied', async () => {
            const { token } = await createAuthenticatedUser({
                name: 'Concurrent Delete Poster',
                email: 'concurrent-delete-poster@example.com',
            });

            const createResponse = await createPost({
                token,
                payload: { title: 'Delete Concurrent Post', content: 'Delete concurrent content' },
            });

            const deletePostByIdSpy = jest
                .spyOn(postQueries, 'deletePostById')
                .mockResolvedValueOnce(false);

            try {
                const response = await deletePost({
                    postId: createResponse.body.id,
                    token,
                    expectedStatus: 404,
                });

                expect(response.body.error).toBe('Post not found');
            } finally {
                deletePostByIdSpy.mockRestore();
            }
        });

        it('returns 401 when deleting a post without authentication', async () => {
            const { token, userId } = await createAuthenticatedUser({
                name: 'Delete Missing Auth',
                email: 'delete-missing-auth@example.com',
            });
            const createResponse = await createPost({
                token,
                payload: { title: 'Protected Delete', content: 'Delete me later' },
            });

            const response = await request(app)
                .delete(`/posts/${createResponse.body.id}`)
                .expect(401);

            expect(response.body.error).toBe('Authentication required');
            expect(userId).toBeDefined();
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

            const createResponse = await createPost({
                token: ownerToken,
                payload: { title: 'Owned Post', content: 'Not yours' },
            });

            const response = await deletePost({
                postId: createResponse.body.id,
                token: actorToken,
                expectedStatus: 403,
            });

            expect(response.body.error).toBe('You can only delete your own posts');
        });
    });
});
