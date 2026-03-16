import { z } from 'zod';
import {
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    USER_EMAIL_MAX_LENGTH,
    validationMessages,
} from '../constants-types';

export const emailSchema = z
    .email(validationMessages.validEmailRequired)
    .max(USER_EMAIL_MAX_LENGTH, validationMessages.emailTooLong)
    .toLowerCase()
    .trim();

export const passwordSchema = z
    .string(validationMessages.passwordRequired)
    .min(PASSWORD_MIN_LENGTH, validationMessages.passwordMinLength(PASSWORD_MIN_LENGTH))
    .max(PASSWORD_MAX_LENGTH, validationMessages.passwordTooLong);
