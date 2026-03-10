import { config } from 'dotenv';
import { z } from 'zod';
import { JWT_SECRET_MIN_LENGTH } from './constants-types/auth';

config();

const envSchema = z.object({
    PORT: z.coerce.number().int().positive().default(3111),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    JWT_SECRET: z
        .string()
        .min(
            JWT_SECRET_MIN_LENGTH,
            `JWT secret must be at least ${JWT_SECRET_MIN_LENGTH} characters`,
        ),
    ALLOWED_ORIGINS: z
        .string()
        .or(z.array(z.string()))
        .transform((val) => {
            if (typeof val === 'string') {
                return val.split(',').map((origin) => origin.trim());
            }
            return val;
        }),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    console.error(z.treeifyError(parsed.error));
    throw new Error('Invalid environment variables');
}

export const env = parsed.data;
