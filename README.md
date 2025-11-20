# Abdu's Backend Engineer Work Sample

This project contains a small TypeScript/Express API that manages users in MongoDB.

## Overview

- TypeScript Express app with Zod-based validation
- MongoDB persistence via Mongoose
- User CRUD endpoints:
  - `POST /users` – create a user
  - `GET /users` – list users with optional creation-date sorting
  - `GET /users/:id` – fetch a single user (bonus)
- Jest test suite with in-memory MongoDB

## Prerequisites

- Node.js: `18.20.8` (see `package.json` engines) - (Recommended to use `nvm` and `.nvmrc`)
- npm: `10.8.2` (see `package.json` engines)
- Docker (optional, for local MongoDB via helper script)

## Quick Start

Follow these steps to get the application running locally:

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

Configuration is loaded through `src/env.ts` using `dotenv` and validated with Zod before the app boots.

Create a `.env` file in the root directory based on the example:

```bash
cp .env.example .env
```

The following variables are supported:

- `PORT`: The port the server will listen on (default: `3111`).
- `MONGODB_URI`: Connection string for MongoDB.
- `ALLOWED_ORIGINS`: A single value, or comma-separated list of allowed CORS origins. For dev, you can set it to `*`

### 3. Start Local Database

This project uses Docker to run a local MongoDB instance.

First, set up the Docker environment variables:

```bash
cp docker/mongodb.env.example docker/mongodb.env
```

Then, start the MongoDB container:

```bash
npm run mongo:start
```

> **Note:** This script runs a MongoDB container on port `27017` with default credentials (`admin`/`password`) - if using the default env vars from the example file.

> **Note:** If you already have a MongoDB instance, set `MONGODB_URI` accordingly in `.env` (for example, a MongoDB Atlas URI).

### 4. Run the Application

Start the development server with hot-reloading:

```bash
npm start
```

### 5. Access API Documentation

Once the server is running, you can access the Swagger UI documentation at:

```text
http://localhost:<YOUR_PORT>/api-docs
```

This interface allows you to explore the API endpoints and test them manually.

## Scripts

| Script                 | Description                                                         |
| :--------------------- | :------------------------------------------------------------------ |
| `npm start`            | Starts the server in development mode with `nodemon`.               |
| `npm run start:prod`   | Starts the server in production-like mode using `ts-node` directly. |
| `npm test`             | Runs the test suite using `jest`.                                   |
| `npm run mongo:start`  | Starts the local MongoDB Docker container.                          |
| `npm run type:check`   | Runs TypeScript type checking.                                      |
| `npm run format:check` | Checks code formatting with Prettier.                               |
| `npm run format:fix`   | Fixes code formatting with Prettier.                                |

## Project Structure

```text
src/
    index.ts          # Process entrypoint, connects to MongoDB and starts HTTP server
    app.ts            # Express app setup, middleware, routes
    env.ts            # Environment variable loading and Zod validation

    routes/
        user-routes.ts  # Express Router for /users endpoints

    controllers/
        user-controller.ts  # Route handlers for user operations

    db/
        models/
            user-model.ts     # Mongoose User schema and model
        queries/
            user-queries.ts   # Query helpers used by controllers
        utils/
            id-validation.ts  # ObjectId validation helper

    middleware/
        validate-request.ts # Zod-based request validation wrapper
        error-handler.ts    # Central error handling middleware

    errors/
        api-errors.ts       # Typed API error classes

    constants-types/
        sort-order.ts       # Sort order constants and type guard

test/
    setup/                # Jest global setup/teardown and per-test setup
    user-routes.test.ts   # Integration tests for /users endpoints
    index.test.ts         # Catch-all 404 test

docker/
    mongodb.env.example   # Example Docker MongoDB env vars

scripts/
    run-mongodb.sh        # Helper to start local MongoDB via Docker
```

Key flows:

- HTTP request → `src/app.ts` → `src/routes/user-routes.ts`
- Request validation with Zod via `validate-request`
- Business logic in `user-controller.ts`
- Persistence in `db/queries/user-queries.ts` backed by `db/models/user-model.ts`
- Errors centralized via `error-handler.ts` and `errors/api-errors.ts`

## Testing

The project uses `Jest`, and `mongodb-memory-server` for fast, isolated tests.

To run the tests:

```bash
npm test
```

Tests are located in the `test/` directory.

## Tech Stack

- **Runtime**: Node.js
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: MongoDB (with Mongoose)
- **Validation**: Zod
- **Testing**: Jest, Supertest
- **Tooling**: ESLint, Prettier, Nodemon

## API Overview

Base URL (local):

- `http://localhost:<PORT>` (default `http://localhost:3111`)

### `POST /users`

Create a new user.

Request body:

```json
{
    "name": "Jane Doe",
    "email": "jane@example.com"
}
```

Constraints (enforced via Zod and Mongoose):

- `name`: required, string, trimmed, length between 3 and 100 characters
- `email`: required, valid email format, lowercased, unique across users

Responses:

- `201 Created` with JSON body containing the created user:

    ```json
    {
        "id": "<mongo-object-id>",
        "name": "Jane Doe",
        "email": "jane@example.com",
        "createdAt": "2025-01-01T00:00:00.000Z",
        "updatedAt": "2025-01-01T00:00:00.000Z"
    }
    ```

- `400 Bad Request` with validation details when payload is invalid
- `409 Conflict` when the email already exists

### `GET /users`

List users, optionally sorted by creation date.

Query parameters:

- `created` (optional):
  - `'asc'` – sort by `createdAt` ascending (oldest first)
  - `'desc'` – sort by `createdAt` descending (newest first)

Examples:

- `GET /users` – unsorted list (default MongoDB behavior)
- `GET /users?created=asc` – ascending creation date
- `GET /users?created=desc` – descending creation date

Responses:

- `200 OK` with JSON array of users (may be empty)

### `GET /users/:id`

Fetch a single user by id.

Path parameters:

- `id`: MongoDB ObjectId

Responses:

- `200 OK` with user JSON when found
- `400 Bad Request` when `id` is not a valid ObjectId
- `404 Not Found` when no user exists for the given `id`

---

## Error Handling Model

- All validation errors from Zod are normalized into a `400` response with shape:

    ```json
    {
        "error": "Validation failed",
        "details": [{ "path": "body.name", "message": "Name is too short" }]
    }
    ```

- Application-specific errors are thrown using subclasses of `APIError` in `errors/api-errors.ts`
- Unknown errors are converted into a `500 Internal Server Error` by `error-handler.ts`

## Additional Notes

- Security headers are added using `helmet`.
- Mongoose models use `timestamps: true` and customize `toJSON` to expose `id` instead of `_id`.
