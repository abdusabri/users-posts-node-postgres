import { config } from 'dotenv';
import { z } from 'zod';
import { JWT_SECRET_MIN_LENGTH, errorMessages, validationMessages } from './constants-types';

config();

const booleanEnvSchema = z.preprocess((value) => {
    if (typeof value === 'boolean') {
        return value;
    }

    if (typeof value === 'string') {
        const normalizedValue = value.trim().toLowerCase();
        if (normalizedValue === 'true') {
            return true;
        }

        if (normalizedValue === 'false') {
            return false;
        }
    }

    return value;
}, z.boolean());

const envSchema = z.object({
    PORT: z.coerce.number().int().positive().default(3111),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//),
    DATABASE_SSL: booleanEnvSchema.default(false),
    DATABASE_SSL_REJECT_UNAUTHORIZED: booleanEnvSchema.default(true),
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
