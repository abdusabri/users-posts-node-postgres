import request from 'supertest';
import { app } from '../../src/app';
import { hashPassword } from '../../src/auth/password';
import { createNewUser } from '../../src/db/queries/user-queries';
import type { IHobby, IUser } from '../../src/constants-types';

export const DEFAULT_TEST_PASSWORD = 'password123';

type CreatePersistedUserInput = {
    name: string;
    email: string;
    favoriteFoods?: string[];
    hobbies?: IHobby[];
};

export async function createPersistedUser({
    name,
    email,
    favoriteFoods,
    hobbies,
}: CreatePersistedUserInput): Promise<IUser> {
    const passwordHash = await hashPassword(DEFAULT_TEST_PASSWORD);
    return createNewUser(name, email, passwordHash, favoriteFoods, hobbies);
}

export async function createAuthenticatedUser({
    name,
    email,
    favoriteFoods,
    hobbies,
}: CreatePersistedUserInput) {
    const createUserResponse = await request(app)
        .post('/users')
        .send({
            name,
            email,
            password: DEFAULT_TEST_PASSWORD,
            favoriteFoods,
            hobbies,
        })
        .expect(201);

    const loginResponse = await request(app)
        .post('/auth/login')
        .send({ email, password: DEFAULT_TEST_PASSWORD })
        .expect(200);

    return {
        userId: createUserResponse.body.id as string,
        token: loginResponse.body.token as string,
    };
}
