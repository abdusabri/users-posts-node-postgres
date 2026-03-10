import { User, IHobby } from '../models/user-model';
import { SORT_ORDER_ASC, type SortOrder } from '../../constants-types';

type UpdateUserInput = {
    name?: string;
    favoriteFoods?: string[];
    hobbies?: IHobby[];
};

export async function findUserByEmail(email: string) {
    return User.findOne({ email });
}

export async function findUserByEmailWithPassword(email: string) {
    return User.findOne({ email }).select('+passwordHash');
}

export async function createNewUser(
    name: string,
    email: string,
    passwordHash: string,
    favoriteFoods?: string[],
    hobbies?: IHobby[],
) {
    return User.create({ name, email, passwordHash, favoriteFoods, hobbies });
}

export async function findUsers(sortOrder?: SortOrder, search?: string) {
    if (!sortOrder && !search) return User.find();

    const direction = sortOrder === SORT_ORDER_ASC ? 1 : -1;
    const query = search ? { $text: { $search: search, $caseSensitive: false } } : {};
    return User.find(query).sort({ createdAt: direction });
}

export async function findUserById(id: string) {
    return User.findById(id);
}

export async function updateUserById(id: string, updates: UpdateUserInput) {
    return User.findByIdAndUpdate(id, updates, { new: true });
}

export async function deleteUserById(id: string) {
    return User.findByIdAndDelete(id);
}
