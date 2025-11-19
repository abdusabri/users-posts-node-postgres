import { config } from 'dotenv';
import { z } from 'zod';

config();

const envSchema = z.object({
    PORT: z.coerce.number().int().positive().default(3111),
    MONGODB_URI: z.string().startsWith('mongodb://'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    console.error(z.treeifyError(parsed.error));
    throw new Error('Invalid environment variables');
}

export const env = parsed.data;
