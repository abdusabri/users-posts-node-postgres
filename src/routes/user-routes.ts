import { Router } from 'express';
import { validateRequest } from '../middleware/validate-request';
import { authenticateRequest } from '../middleware/authenticate-request';
import {
    createUser,
    getUsers,
    getUserById,
    updateUser,
    deleteUser,
} from '../controllers/user-controller';
import {
    createUserSchema,
    deleteUserSchema,
    getUserByIdSchema,
    getUsersSchema,
    patchUserSchema,
} from './user-route-schemas';

export {
    createUserRequestBodySchema,
    createUserSchema,
    favoriteFoodSchema,
    getUserByIdSchema,
    getUsersQuerySchema,
    getUsersSchema,
    hobbySchema,
    nameSchema,
    patchUserRequestBodySchema,
    patchUserSchema,
    userIdParamsSchema,
} from './user-route-schemas';

export const userRouter = Router();

userRouter.post('/', validateRequest(createUserSchema), createUser);

userRouter.get('/', validateRequest(getUsersSchema), getUsers);

userRouter.get('/:id', validateRequest(getUserByIdSchema), getUserById);

userRouter.use(authenticateRequest);

userRouter.patch('/:id', validateRequest(patchUserSchema), updateUser);

userRouter.delete('/:id', validateRequest(deleteUserSchema), deleteUser);
