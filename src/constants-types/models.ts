import { z } from 'zod';
import { HOBBY_FREQUENCY_MIN_PER_WEEK } from './field-limits';

export const postSchema = z.object({
    id: z.string(),
    title: z.string(),
    content: z.string(),
    author: z.string(),
    createdAt: z.date(),
    updatedAt: z.date(),
});

export type IPost = z.infer<typeof postSchema>;

export const hobbySchema = z.object({
    name: z.string(),
    frequencyPerWeek: z.number().int().min(HOBBY_FREQUENCY_MIN_PER_WEEK),
});

export type IHobby = z.infer<typeof hobbySchema>;

export const userSchema = z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    favoriteFoods: z.array(z.string()),
    hobbies: z.array(hobbySchema),
    posts: z.array(postSchema),
    createdAt: z.date(),
    updatedAt: z.date(),
});

export type IUser = z.infer<typeof userSchema>;

export const userWithPasswordSchema = userSchema.extend({
    passwordHash: z.string(),
});

export type IUserWithPassword = z.infer<typeof userWithPasswordSchema>;

export const userUpdateSchema = z.object({
    name: z.string().optional(),
    favoriteFoods: z.array(z.string()).optional(),
    hobbies: z.array(hobbySchema).optional(),
});

export type UpdateUserInput = z.infer<typeof userUpdateSchema>;
