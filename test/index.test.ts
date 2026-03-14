import { describe, expect, test } from '@jest/globals';
import request from 'supertest';
import { app } from '../src/app';

describe('Health route', () => {
    test('returns 200 for health checks', async () => {
        const response = await request(app).get('/health').expect(200);

        expect(response.body).toEqual({ status: 'ok' });
    });
});

describe('Catch-all route', () => {
    test('returns 404 for unknown paths', async () => {
        const response = await request(app).get('/non-existent-route').expect(404);

        expect(response.body).toEqual({ error: 'Route not found' });
    });
});
