# Backend Engineer Work Sample

This project skeleton contains a basic Express setup one endpoint to create a user and one endpoint to fetch all users, as well as a basic empty unit test.

## Scripts

`npm start` starts the server

`npm test` executes the tests

## Goal

1. Adjust POST /users that it accepts a user and stores it in a database.
    - The user should have a unique id, a name, a unique email address and a creation date
2. Adjust GET /users that it returns (all) users from the database.
    - This endpoint should be able to receive a query parameter `created` which sorts users by creation date ascending or descending.

Feel free to add or change this project as you like.

## Environment Variables

Create an `.env` file based on `.env.example`. The server loads configuration through `src/env.ts`, which validates required keys via Zod before booting. Ensure `MONGODB_URI` and `PORT` are defined (or rely on the defaults baked into the schema) before running scripts.

## Local MongoDB

1. Copy the sample env file and adjust credentials if needed.

```bash
cp docker/mongodb.env.example docker/mongodb.env
```

1. Start the container through the helper script (or `npm run mongo:start`).

```bash
bash scripts/run-mongodb.sh
```

1. The script sources `docker/mongodb.env` and runs the equivalent of:

```bash
docker run -d -p 27017:27017 -e MONGO_INITDB_ROOT_USERNAME=admin -e MONGO_INITDB_ROOT_PASSWORD=password --name my-mongodb mongo:latest
```
