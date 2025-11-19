import { isObjectIdOrHexString } from 'mongoose';

export function isValidId(id: string): boolean {
    return isObjectIdOrHexString(id);
}
