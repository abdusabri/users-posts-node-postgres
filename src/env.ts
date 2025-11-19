import { config } from 'dotenv';
import { z } from 'zod';

config();

const envSchema = z.object({
    PORT: z.coerce.number().int().positive().default(3111),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    console.error(parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment variables');
}

export const env = parsed.data;
