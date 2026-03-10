import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../src/app';
import { createNewUser, findUserById } from '../src/db/queries/user-queries';

describe('Post routes', () => {
    describe('POST /posts', () => {
        it('creates a post when payload is valid', async () => {
            const author = await createNewUser('Poster', 'poster@example.com');
            const payload = {
                title: 'First Post',
                content: 'This is the first post',
                authorId: author.id,
            };

            const response = await request(app).post('/posts').send(payload).expect(201);

            expect(response.body).toMatchObject({
                title: payload.title,
                content: payload.content,
                author: author.id,
            });

            const updatedAuthor = await findUserById(author.id);
            expect(updatedAuthor?.posts?.length).toBe(1);
            expect(updatedAuthor?.posts?.[0].title).toBe(payload.title);
        });

        it('returns validation errors for missing title', async () => {
            const author = await createNewUser('Poster', 'missing-title@example.com');

            const response = await request(app)
                .post('/posts')
                .send({ content: 'No title', authorId: author.id })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.title');
        });

        it('returns validation errors for missing content', async () => {
            const author = await createNewUser('Poster', 'missing-content@example.com');

            const response = await request(app)
                .post('/posts')
                .send({ title: 'No Content', authorId: author.id })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.content');
        });

        it('rejects invalid author ids', async () => {
            const response = await request(app)
                .post('/posts')
                .send({ title: 'Bad Author', content: 'Invalid ID', authorId: 'not-an-id' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.authorId');
        });

        it('returns 404 when author does not exist', async () => {
            const missingAuthor = new mongoose.Types.ObjectId().toHexString();

            const response = await request(app)
                .post('/posts')
                .send({ title: 'Missing Author', content: 'No user', authorId: missingAuthor })
                .expect(404);

            expect(response.body.error).toBe('Author not found');
        });

        it('rejects duplicate post titles', async () => {
            const author = await createNewUser('Poster', 'duplicate-title@example.com');
            const payload = {
                title: 'Unique Title',
                content: 'Duplicate attempt',
                authorId: author.id,
            };

            await request(app).post('/posts').send(payload).expect(201);

            const response = await request(app).post('/posts').send(payload).expect(409);

            expect(response.body.error).toBe('Post title already exists');
        });
    });

    describe('GET /posts', () => {
        it('returns an empty array when no posts exist', async () => {
            const response = await request(app).get('/posts').expect(200);

            expect(response.body).toEqual([]);
        });

        it('returns persisted posts', async () => {
            const firstAuthor = await createNewUser('Poster One', 'poster-one@example.com');
            const secondAuthor = await createNewUser('Poster Two', 'poster-two@example.com');

            await request(app)
                .post('/posts')
                .send({
                    title: 'First Persisted Post',
                    content: 'First content',
                    authorId: firstAuthor.id,
                })
                .expect(201);

            await request(app)
                .post('/posts')
                .send({
                    title: 'Second Persisted Post',
                    content: 'Second content',
                    authorId: secondAuthor.id,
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
            const author = await createNewUser('Lookup Poster', 'lookup-poster@example.com');
            const createResponse = await request(app)
                .post('/posts')
                .send({
                    title: 'Lookup Post',
                    content: 'Lookup content',
                    authorId: author.id,
                })
                .expect(201);

            const response = await request(app).get(`/posts/${createResponse.body.id}`).expect(200);

            expect(response.body).toMatchObject({
                id: createResponse.body.id,
                title: 'Lookup Post',
                content: 'Lookup content',
                author: author.id,
            });
        });

        it('returns 404 for non-existent post', async () => {
            const missingId = new mongoose.Types.ObjectId().toHexString();

            const response = await request(app).get(`/posts/${missingId}`).expect(404);

            expect(response.body.error).toBe('Post not found');
        });

        it('rejects invalid object id formats', async () => {
            const response = await request(app).get('/posts/not-a-valid-id').expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('params.id');
        });
    });
});
