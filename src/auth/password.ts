import bcryptjs from 'bcryptjs';
import { PASSWORD_SALT_ROUNDS } from '../constants-types';

export const DUMMY_PASSWORD_HASH = bcryptjs.hashSync('dummy_password', PASSWORD_SALT_ROUNDS);

export async function hashPassword(password: string) {
    return bcryptjs.hash(password, PASSWORD_SALT_ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string) {
    return bcryptjs.compare(password, passwordHash);
}
