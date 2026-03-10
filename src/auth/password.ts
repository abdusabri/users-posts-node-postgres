import bcryptjs from 'bcryptjs';
import { PASSWORD_SALT_ROUNDS } from '../constants-types/auth';

export async function hashPassword(password: string) {
    return bcryptjs.hash(password, PASSWORD_SALT_ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string) {
    return bcryptjs.compare(password, passwordHash);
}
