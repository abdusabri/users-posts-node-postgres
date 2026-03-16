# Deployment Guide

This repository now targets PostgreSQL 18 on Amazon RDS and container runtime on AWS Fargate.

## Recommended Architecture

-   Amazon RDS for PostgreSQL 18 for persistence
-   Amazon ECR for the API image
-   Amazon ECS with AWS Fargate for the running service
-   AWS Secrets Manager or ECS task secrets for sensitive values

Application flow:

1. A client calls the ECS service endpoint through your load balancer.
2. A Fargate task runs the API container on port `3111`.
3. The API connects to Amazon RDS for PostgreSQL over the VPC network.
4. PostgreSQL stores data with native `uuidv7()` primary keys.

## Runtime Configuration

Required environment variables:

-   `DATABASE_URL`
-   `JWT_SECRET`
-   `ALLOWED_ORIGINS`

Optional environment variables:

-   `PORT`, defaults to `3111`
-   `DATABASE_SSL`, use `true` for Amazon RDS
-   `DATABASE_SSL_REJECT_UNAUTHORIZED`, usually keep `true`

Example production values:

```text
PORT=3111
DATABASE_URL=postgresql://app_user:<password>@users-posts.cluster-xxxxxxxxxxxx.us-east-1.rds.amazonaws.com:5432/users
DATABASE_SSL=true
DATABASE_SSL_REJECT_UNAUTHORIZED=true
JWT_SECRET=<generate-a-random-string-with-at-least-32-characters>
ALLOWED_ORIGINS=https://your-frontend.example.com
```

## 1. Create Amazon RDS for PostgreSQL 18

Create an RDS PostgreSQL 18 instance or cluster in the same VPC where you plan to run ECS.

Recommended baseline:

-   Engine: Amazon RDS for PostgreSQL 18
-   Database name: `users`
-   Application user: dedicated non-superuser account
-   Public access: disabled unless you explicitly need it
-   Backup retention: enabled according to your recovery requirements
-   Security group: allow inbound `5432` only from the ECS task security group and approved admin sources

After the instance is ready:

1. Note the RDS endpoint.
2. Create the application database if you did not do so during provisioning.
3. Create the application user and grant least-privilege access.

## 2. Initialize the schema

This application expects the PostgreSQL schema to exist before normal traffic starts.

Run the schema initializer against the target database:

```bash
npm install
npm run db:migrate
```

In AWS, the usual pattern is to run the equivalent compiled command in a one-off task before or during deployment:

```bash
node dist/db/init.js
```

The migrations create:

-   `users`
-   `posts`
-   `user_favorite_foods`
-   `user_hobbies`

## 3. Build and push the image to Amazon ECR

Create the repository:

```bash
aws ecr create-repository --repository-name users-posts-api --region <your-region>
```

Build, tag, and push:

```bash
docker build -t users-posts-api:latest .
aws ecr get-login-password --region <your-region> | docker login --username AWS --password-stdin <aws-account-id>.dkr.ecr.<your-region>.amazonaws.com
docker tag users-posts-api:latest <aws-account-id>.dkr.ecr.<your-region>.amazonaws.com/users-posts-api:latest
docker push <aws-account-id>.dkr.ecr.<your-region>.amazonaws.com/users-posts-api:latest
```

## 4. Create the ECS and Fargate resources

Provision these AWS resources:

-   ECS cluster
-   Task execution role
-   Task role
-   Fargate task definition
-   ECS service
-   Application Load Balancer
-   Target group with health check path `/health`

Recommended task definition settings:

-   Container port: `3111`
-   Health check path: `/health`
-   Log driver: `awslogs`
-   CPU and memory sized for your expected load

Inject runtime configuration through ECS environment variables and secrets.

Suggested secret split:

-   `DATABASE_URL` from AWS Secrets Manager or Parameter Store
-   `JWT_SECRET` from AWS Secrets Manager or Parameter Store
-   `ALLOWED_ORIGINS` as environment config or secret, depending on your preference

## 5. Networking and Security

-   Place ECS tasks and RDS in the same VPC
-   Prefer private subnets for both ECS tasks and RDS
-   Use a load balancer for public traffic instead of exposing tasks directly
-   Restrict the RDS security group to the ECS task security group
-   Keep `DATABASE_SSL=true` for RDS traffic

## 6. Local-to-Prod Switching

The application now switches database targets entirely through environment variables.

Examples:

-   Local Docker PostgreSQL:

    ```text
    DATABASE_URL=postgresql://postgres:password@localhost:5432/users
    DATABASE_SSL=false
    DATABASE_SSL_REJECT_UNAUTHORIZED=true
    ```

-   Amazon RDS PostgreSQL 18:

    ```text
    DATABASE_URL=postgresql://app_user:<password>@users-posts.cluster-xxxxxxxxxxxx.us-east-1.rds.amazonaws.com:5432/users
    DATABASE_SSL=true
    DATABASE_SSL_REJECT_UNAUTHORIZED=true
    ```

No code changes are required to move between local and production databases.

## 7. Recommended Deployment Sequence

1. Provision RDS PostgreSQL 18.
2. Build and push the API image to ECR.
3. Run schema initialization against the target database.
4. Deploy or update the ECS service on Fargate.
5. Verify `/health`, `/api-docs`, `/users`, and `/posts`.

## Operational Notes

-   This project assumes PostgreSQL 18 because the schema uses native `uuidv7()` defaults.
-   If you deploy to an older PostgreSQL major version, schema initialization will fail.
-   Keep the RDS engine version pinned to PostgreSQL 18 or later.
