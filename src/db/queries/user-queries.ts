import { User } from '../models/user-model';
import { SORT_ORDER_ASC, SortOrder } from '../../constants-types/sort-order';

export async function findUserByEmail(email: string) {
    return User.findOne({ email });
}

export async function createNewUser(name: string, email: string) {
    return User.create({ name, email });
}

export async function findAllUsers(sortOrder?: SortOrder) {
    if (!sortOrder) return User.find();

    const direction = sortOrder === SORT_ORDER_ASC ? 1 : -1;
    return User.find().sort({ createdAt: direction });
}

export async function findUserById(id: string) {
    return User.findById(id);
}

export async function updateUserName(id: string, name: string) {
    return User.findByIdAndUpdate(id, { name }, { new: true });
}

export async function deleteUserById(id: string) {
    return User.findByIdAndDelete(id);
}
