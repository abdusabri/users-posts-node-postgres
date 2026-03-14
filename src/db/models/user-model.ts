import { z } from 'zod';
import { HOBBY_FREQUENCY_MIN_PER_WEEK } from '../../constants-types';
import type { IPost } from './post-model';

export const hobbySchema = z.object({
    name: z.string(),
    frequencyPerWeek: z.number().int().min(HOBBY_FREQUENCY_MIN_PER_WEEK),
});

export type IHobby = z.infer<typeof hobbySchema>;

export type IUser = {
    id: string;
    name: string;
    email: string;
    favoriteFoods?: string[];
    hobbies?: IHobby[];
    posts?: IPost[];
    createdAt: Date;
    updatedAt: Date;
};

export type IUserWithPassword = IUser & {
    passwordHash: string;
};
