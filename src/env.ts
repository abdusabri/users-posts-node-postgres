import { config } from 'dotenv';
import { z } from 'zod';
import { JWT_SECRET_MIN_LENGTH, errorMessages, validationMessages } from './constants-types';

config();

const envSchema = z.object({
    PORT: z.coerce.number().int().positive().default(3111),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    JWT_SECRET: z
        .string()
        .min(JWT_SECRET_MIN_LENGTH, validationMessages.jwtSecretMinLength(JWT_SECRET_MIN_LENGTH)),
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
    throw new Error(errorMessages.invalidEnvironmentVariables);
}

export const env = parsed.data;
