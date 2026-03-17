import { OpenAPIRegistry, OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import {
    HOBBY_FREQUENCY_MIN_PER_WEEK,
    POST_CONTENT_MIN_LENGTH,
    POST_TITLE_MAX_LENGTH,
    POST_TITLE_MIN_LENGTH,
} from '../constants-types';
import { loginRequestBodySchema } from '../routes/auth-route-schemas';
import {
    createUserRequestBodySchema,
    favoriteFoodSchema,
    getUsersQuerySchema,
    hobbySchema as userHobbyRequestSchema,
    patchUserRequestBodySchema,
    userIdParamsSchema,
} from '../routes/user-route-schemas';
import { postIdParamsSchema, postRequestBodySchema } from '../routes/post-route-schemas';

const registry = new OpenAPIRegistry();

registry.registerComponent('securitySchemes', 'BearerAuth', {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
});

const isoDateTimeSchema = z.string().datetime();

const healthResponseSchema = z
    .object({
        status: z.literal('ok'),
    })
    .meta({ id: 'HealthResponse' });

const errorResponseSchema = z
    .object({
        error: z.string(),
    })
    .meta({ id: 'ErrorResponse' });

const validationErrorResponseSchema = z
    .object({
        error: z.string(),
        details: z.array(
            z.object({
                path: z.string(),
                message: z.string(),
            }),
        ),
    })
    .meta({ id: 'ValidationErrorResponse' });

const hobbySchema = z
    .object({
        name: userHobbyRequestSchema.shape.name,
        frequencyPerWeek: z.number().int().min(HOBBY_FREQUENCY_MIN_PER_WEEK),
    })
    .meta({ id: 'Hobby' });

const postSchema = z
    .object({
        id: z.string().uuid(),
        title: z.string().min(POST_TITLE_MIN_LENGTH).max(POST_TITLE_MAX_LENGTH),
        content: z.string().min(POST_CONTENT_MIN_LENGTH),
        author: z.string().uuid(),
        createdAt: isoDateTimeSchema,
        updatedAt: isoDateTimeSchema,
    })
    .meta({ id: 'Post' });

const userSchema = z
    .object({
        id: z.string().uuid(),
        name: createUserRequestBodySchema.shape.name,
        email: createUserRequestBodySchema.shape.email,
        favoriteFoods: z.array(favoriteFoodSchema),
        hobbies: z.array(hobbySchema),
        posts: z.array(postSchema),
        createdAt: isoDateTimeSchema,
        updatedAt: isoDateTimeSchema,
    })
    .meta({ id: 'User' });

const usersSchema = z.array(userSchema).meta({ id: 'UserList' });
const postsSchema = z.array(postSchema).meta({ id: 'PostList' });
const loginResponseSchema = z
    .object({
        token: z.string(),
    })
    .meta({ id: 'LoginResponse' });

const createUserRequestSchema = createUserRequestBodySchema.meta({ id: 'CreateUserRequest' });
const updateUserRequestSchema = patchUserRequestBodySchema.meta({ id: 'UpdateUserRequest' });
const createPostRequestSchema = postRequestBodySchema.meta({ id: 'CreatePostRequest' });
const updatePostRequestSchema = postRequestBodySchema.meta({ id: 'UpdatePostRequest' });
const loginRequestSchema = loginRequestBodySchema.meta({ id: 'LoginRequest' });

function jsonContent(schema: z.ZodTypeAny) {
    return {
        'application/json': {
            schema,
        },
    };
}

function errorResponses(statusCodes: readonly string[]) {
    return Object.fromEntries(
        statusCodes.map((statusCode) => [
            statusCode,
            {
                description: 'Error response',
                content: jsonContent(errorResponseSchema),
            },
        ]),
    );
}

registry.registerPath({
    method: 'get',
    path: '/health',
    tags: ['System'],
    summary: 'Check API health',
    responses: {
        '200': {
            description: 'API is healthy',
            content: jsonContent(healthResponseSchema),
        },
    },
});

registry.registerPath({
    method: 'get',
    path: '/openapi.json',
    tags: ['Docs'],
    summary: 'Get the generated OpenAPI document',
    responses: {
        '200': {
            description: 'OpenAPI document',
        },
    },
});

registry.registerPath({
    method: 'post',
    path: '/auth/login',
    tags: ['Auth'],
    summary: 'Authenticate a user and issue a JWT',
    request: {
        body: {
            required: true,
            content: jsonContent(loginRequestSchema),
        },
    },
    responses: {
        '200': {
            description: 'Authenticated successfully',
            content: jsonContent(loginResponseSchema),
        },
        '400': {
            description: 'Validation failed',
            content: jsonContent(validationErrorResponseSchema),
        },
        '401': {
            description: 'Authentication failed',
            content: jsonContent(errorResponseSchema),
        },
    },
});

registry.registerPath({
    method: 'post',
    path: '/users',
    tags: ['Users'],
    summary: 'Create a user',
    request: {
        body: {
            required: true,
            content: jsonContent(createUserRequestSchema),
        },
    },
    responses: {
        '201': {
            description: 'Created user',
            content: jsonContent(userSchema),
        },
        '400': {
            description: 'Validation failed',
            content: jsonContent(validationErrorResponseSchema),
        },
        '409': {
            description: 'Email already exists',
            content: jsonContent(errorResponseSchema),
        },
    },
});

registry.registerPath({
    method: 'get',
    path: '/users',
    tags: ['Users'],
    summary: 'List users',
    request: {
        query: getUsersQuerySchema,
    },
    responses: {
        '200': {
            description: 'Users list',
            content: jsonContent(usersSchema),
        },
        '400': {
            description: 'Validation failed',
            content: jsonContent(validationErrorResponseSchema),
        },
    },
});

registry.registerPath({
    method: 'get',
    path: '/users/{id}',
    tags: ['Users'],
    summary: 'Get a user by id',
    request: {
        params: userIdParamsSchema,
    },
    responses: {
        '200': {
            description: 'User details',
            content: jsonContent(userSchema),
        },
        '400': {
            description: 'Validation failed',
            content: jsonContent(validationErrorResponseSchema),
        },
        ...errorResponses(['404']),
    },
});

registry.registerPath({
    method: 'patch',
    path: '/users/{id}',
    tags: ['Users'],
    summary: 'Update a user',
    security: [{ BearerAuth: [] }],
    request: {
        params: userIdParamsSchema,
        body: {
            required: true,
            content: jsonContent(updateUserRequestSchema),
        },
    },
    responses: {
        '200': {
            description: 'Updated user',
            content: jsonContent(userSchema),
        },
        '400': {
            description: 'Validation failed',
            content: jsonContent(validationErrorResponseSchema),
        },
        ...errorResponses(['401', '403', '404']),
    },
});

registry.registerPath({
    method: 'delete',
    path: '/users/{id}',
    tags: ['Users'],
    summary: 'Delete a user',
    security: [{ BearerAuth: [] }],
    request: {
        params: userIdParamsSchema,
    },
    responses: {
        '204': {
            description: 'User deleted',
        },
        '400': {
            description: 'Validation failed',
            content: jsonContent(validationErrorResponseSchema),
        },
        ...errorResponses(['401', '403', '404']),
    },
});

registry.registerPath({
    method: 'get',
    path: '/posts',
    tags: ['Posts'],
    summary: 'List posts',
    responses: {
        '200': {
            description: 'Posts list',
            content: jsonContent(postsSchema),
        },
    },
});

registry.registerPath({
    method: 'get',
    path: '/posts/{id}',
    tags: ['Posts'],
    summary: 'Get a post by id',
    request: {
        params: postIdParamsSchema,
    },
    responses: {
        '200': {
            description: 'Post details',
            content: jsonContent(postSchema),
        },
        '400': {
            description: 'Validation failed',
            content: jsonContent(validationErrorResponseSchema),
        },
        ...errorResponses(['404']),
    },
});

registry.registerPath({
    method: 'post',
    path: '/posts',
    tags: ['Posts'],
    summary: 'Create a post',
    security: [{ BearerAuth: [] }],
    request: {
        body: {
            required: true,
            content: jsonContent(createPostRequestSchema),
        },
    },
    responses: {
        '201': {
            description: 'Created post',
            content: jsonContent(postSchema),
        },
        '400': {
            description: 'Validation failed',
            content: jsonContent(validationErrorResponseSchema),
        },
        ...errorResponses(['401', '404', '409']),
    },
});

registry.registerPath({
    method: 'put',
    path: '/posts/{id}',
    tags: ['Posts'],
    summary: 'Update a post',
    security: [{ BearerAuth: [] }],
    request: {
        params: postIdParamsSchema,
        body: {
            required: true,
            content: jsonContent(updatePostRequestSchema),
        },
    },
    responses: {
        '200': {
            description: 'Updated post',
            content: jsonContent(postSchema),
        },
        '400': {
            description: 'Validation failed',
            content: jsonContent(validationErrorResponseSchema),
        },
        ...errorResponses(['401', '403', '404', '409']),
    },
});

registry.registerPath({
    method: 'delete',
    path: '/posts/{id}',
    tags: ['Posts'],
    summary: 'Delete a post',
    security: [{ BearerAuth: [] }],
    request: {
        params: postIdParamsSchema,
    },
    responses: {
        '204': {
            description: 'Post deleted',
        },
        '400': {
            description: 'Validation failed',
            content: jsonContent(validationErrorResponseSchema),
        },
        ...errorResponses(['401', '403', '404']),
    },
});

const generator = new OpenApiGeneratorV3(registry.definitions);

export const openApiDocument = generator.generateDocument({
    openapi: '3.0.0',
    info: {
        title: 'Users & Posts API',
        version: '1.0.0',
        description: 'API for managing users and posts',
    },
    servers: [
        {
            url: '/',
            description: 'Current server',
        },
    ],
});
