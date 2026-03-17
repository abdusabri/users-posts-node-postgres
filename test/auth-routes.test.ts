import request from 'supertest';
import { app } from '../src/app';
import { createPersistedUser } from './helpers/auth-helper';

describe('Auth routes', () => {
    describe('POST /auth/login', () => {
        it('returns a JWT for valid credentials', async () => {
            await createPersistedUser({ name: 'Login User', email: 'login-user@example.com' });

            const response = await request(app)
                .post('/auth/login')
                .send({ email: 'login-user@example.com', password: 'password123' })
                .expect(200);

            expect(response.body.token).toEqual(expect.any(String));
        });

        it('normalizes email input before authentication', async () => {
            await createPersistedUser({ name: 'Login User', email: 'login-user@example.com' });

            const response = await request(app)
                .post('/auth/login')
                .send({ email: 'LOGIN-USER@EXAMPLE.COM', password: 'password123' })
                .expect(200);

            expect(response.body.token).toEqual(expect.any(String));
        });

        it('returns 401 for an invalid password', async () => {
            await createPersistedUser({
                name: 'Invalid Password User',
                email: 'invalid-password@example.com',
            });

            const response = await request(app)
                .post('/auth/login')
                .send({ email: 'invalid-password@example.com', password: 'wrongpass123' })
                .expect(401);

            expect(response.body.error).toBe('Invalid email or password');
        });

        it('returns validation errors for missing password', async () => {
            const response = await request(app)
                .post('/auth/login')
                .send({ email: 'missing-password@example.com' })
                .expect(400);

            expect(response.body.error).toBe('Validation failed');
            expect(response.body.details[0].path).toBe('body.password');
        });
    });
});
