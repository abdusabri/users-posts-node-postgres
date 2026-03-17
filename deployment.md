# Deployment Guide

This repository is the PostgreSQL deployment track of the Users & Posts API. You can keep the MongoDB version deployed in parallel, but any SQL-specific runtime resources should use a distinct suffix such as `-sql` to avoid collisions.

This guide calls out:

- what can stay shared across both deployments
- what should be renamed or provisioned separately for the SQL version
- how to set up Amazon RDS for PostgreSQL 18 for this repository

## Recommended Architecture

- Amazon RDS for PostgreSQL 18 for persistence
- Amazon ECR for the SQL API image
- Amazon ECS with AWS Fargate for the running SQL service
- AWS Secrets Manager or ECS task secrets for sensitive values

Application flow:

1. A client calls the ECS service endpoint through your load balancer.
2. A Fargate task runs the SQL API container on port `3111`.
3. The API connects to Amazon RDS for PostgreSQL over the VPC network.
4. PostgreSQL stores data with native `uuidv7()` primary keys.

## Shared vs SQL-specific AWS resources

These items can usually stay shared between the MongoDB and PostgreSQL deployments if that already matches your AWS setup:

- VPC, private subnets, route tables, NAT, and general networking
- ECS task execution role and its permissions for pulling from ECR and writing logs
- IAM policies for CloudWatch Logs, Secrets Manager, and ECS task startup
- Application Load Balancer, if you want to route both versions through the same ALB using separate target groups and listener rules
- A general Secrets Manager strategy and naming convention

These items should be separate for the SQL deployment and should use a `-sql` suffix or another clearly distinct name:

- RDS instance identifier, subnet group, parameter group, and database secret
- ECR repository
- ECS task definition family
- ECS service name
- ECS container name
- Target group
- CloudWatch log group, if you want cleaner separation

Suggested SQL resource names:

- ECR repository: `users-posts-api-sql`
- ECS task definition family: `users-posts-api-sql`
- ECS service: `users-posts-api-sql`
- ECS container: `users-posts-api-sql`
- Target group: `users-posts-api-sql-tg`
- CloudWatch log group: `/ecs/users-posts-api-sql`
- RDS instance identifier: `users-posts-db-sql`
- Secrets Manager secret for database URL: `users-posts/sql/prod/database-url`

## Runtime Configuration

Required environment variables:

- `DATABASE_URL`
- `JWT_SECRET`
- `ALLOWED_ORIGINS`

Optional environment variables:

- `PORT`, defaults to `3111`
- `DATABASE_SSL`, use `true` for Amazon RDS
- `DATABASE_SSL_REJECT_UNAUTHORIZED`, usually keep `true`

Example production values:

```text
PORT=3111
DATABASE_URL=postgresql://app_user:<password>@users-posts-db-sql.xxxxxxxxxxxx.us-east-1.rds.amazonaws.com:5432/users
DATABASE_SSL=true
DATABASE_SSL_REJECT_UNAUTHORIZED=true
JWT_SECRET=<generate-a-random-string-with-at-least-32-characters>
ALLOWED_ORIGINS=https://your-frontend.example.com
```

## 1. Create Amazon RDS for PostgreSQL 18

Create an RDS PostgreSQL 18 instance in the same VPC where you plan to run ECS. Use a separate SQL-specific identifier so it does not overlap mentally or operationally with the MongoDB deployment.

Recommended baseline:

- Engine: Amazon RDS for PostgreSQL 18
- DB instance identifier: `users-posts-db-sql`
- Template: `Production` for real deployments, `Dev/Test` only for non-production environments
- Engine version: pin PostgreSQL `18.x`
- Instance class: choose based on expected load, for example `db.t4g.micro` for small dev/test or a larger class for production
- Storage type and size: start with gp3 and size for your expected data plus backups
- Multi-AZ: optional for dev/test, recommended for production
- DB subnet group: private subnets only
- Public access: disabled unless you explicitly need it
- VPC security group: allow inbound `5432` only from the ECS task security group and approved admin sources
- Database name: `users`
- Application user: dedicated non-superuser account
- Backup retention: enabled according to your recovery requirements
- Deletion protection: enable for production unless you have a strong reason not to

Recommended setup flow in the AWS console:

1. Open RDS and choose to create a PostgreSQL database.
2. Select PostgreSQL 18.
3. Set the DB instance identifier to `users-posts-db-sql`.
4. Set the initial database name to `users`.
5. Create a dedicated master user, or create the application user later and keep the master user for administration only.
6. Place the instance in the same VPC as ECS and select private subnets through your DB subnet group.
7. Disable public access unless you intentionally connect from outside the VPC.
8. Attach a security group that only allows port `5432` from the ECS task security group and approved admin access.
9. Enable automated backups and set a retention window that matches your recovery requirements.
10. Store credentials in AWS Secrets Manager if you want rotation and easier ECS integration.

If you prefer the AWS CLI, the shape looks like this:

```bash
aws rds create-db-instance \
  --db-instance-identifier users-posts-db-sql \
  --engine postgres \
  --engine-version 18 \
  --db-instance-class db.t4g.micro \
  --allocated-storage 20 \
  --storage-type gp3 \
  --master-username <master-username> \
  --master-user-password '<strong-password>' \
  --db-name users \
  --vpc-security-group-ids <rds-security-group-id> \
  --db-subnet-group-name <private-db-subnet-group> \
  --no-publicly-accessible \
  --backup-retention-period 7 \
  --region <your-region>
```

After the instance is ready:

1. Note the instance endpoint, for example `users-posts-db-sql.xxxxxxxxxxxx.us-east-1.rds.amazonaws.com`.
2. Verify the `users` database exists, or create it if you did not set `--db-name` during provisioning.
3. Create the application user if you do not want the app to use the master account.
4. Grant only the database privileges the app needs.
5. Build the final `DATABASE_URL` and store it in Secrets Manager or ECS secrets.

Example SQL to run from a privileged connection:

```sql
CREATE USER app_user WITH PASSWORD '<strong-app-password>';
GRANT CONNECT ON DATABASE users TO app_user;
\c users
GRANT USAGE, CREATE ON SCHEMA public TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO app_user;
```

Example secret value:

```text
postgresql://app_user:<password>@users-posts-db-sql.xxxxxxxxxxxx.us-east-1.rds.amazonaws.com:5432/users
```

Notes for this repository:

- Keep `DATABASE_SSL=true` in ECS when connecting to RDS.
- Leave `DATABASE_SSL_REJECT_UNAUTHORIZED=true` unless you have a deliberate certificate-validation exception.
- This codebase requires PostgreSQL 18 or later because the schema uses native `uuidv7()` defaults.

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

For ECS, the cleanest pattern is to run this as a one-off task using the same SQL image and the same `DATABASE_URL` secret before you roll out the long-running service.

The migrations create:

- `users`
- `posts`
- `user_favorite_foods`
- `user_hobbies`

## 3. Build and push the image to Amazon ECR

Create the repository:

```bash
aws ecr create-repository --repository-name users-posts-api-sql --region <your-region>
```

Build, tag, and push:

```bash
docker build -t users-posts-api-sql:latest .
aws ecr get-login-password --region <your-region> | docker login --username AWS --password-stdin <aws-account-id>.dkr.ecr.<your-region>.amazonaws.com
docker tag users-posts-api-sql:latest <aws-account-id>.dkr.ecr.<your-region>.amazonaws.com/users-posts-api-sql:latest
docker push <aws-account-id>.dkr.ecr.<your-region>.amazonaws.com/users-posts-api-sql:latest
```

Using the `-sql` suffix keeps the PostgreSQL container image distinct from the MongoDB deployment image.

## 4. Create the ECS and Fargate resources

Provision these AWS resources:

- ECS cluster, either shared or SQL-specific depending on your preference
- Task execution role
- Task role
- Fargate task definition
- ECS service
- Application Load Balancer
- Target group with health check path `/health`

If you are sharing an existing ECS cluster or ALB with the MongoDB deployment, keep the shared resources but create separate SQL-specific runtime resources such as:

- Task definition family: `users-posts-api-sql`
- Service name: `users-posts-api-sql`
- Container name: `users-posts-api-sql`
- Target group: `users-posts-api-sql-tg`
- Listener rule or hostname that routes to the SQL target group

Recommended task definition settings:

- Family: `users-posts-api-sql`
- Container image: `<aws-account-id>.dkr.ecr.<your-region>.amazonaws.com/users-posts-api-sql:latest`
- Container port: `3111`
- Health check path: `/health`
- Log driver: `awslogs`
- Log group: `/ecs/users-posts-api-sql`
- CPU and memory sized for your expected load

Inject runtime configuration through ECS environment variables and secrets.

Suggested secret split:

- `DATABASE_URL` from AWS Secrets Manager or Parameter Store
- `JWT_SECRET` from AWS Secrets Manager or Parameter Store
- `ALLOWED_ORIGINS` as environment config or secret, depending on your preference

Suggested ECS mapping for the SQL version:

- Secret: `users-posts/sql/prod/database-url` -> `DATABASE_URL`
- Secret: `users-posts/shared/prod/jwt-secret` or SQL-specific equivalent -> `JWT_SECRET`
- Environment variable: `DATABASE_SSL=true`
- Environment variable: `DATABASE_SSL_REJECT_UNAUTHORIZED=true`
- Environment variable: `ALLOWED_ORIGINS=https://your-frontend.example.com`

## 5. Networking and Security

- Place ECS tasks and RDS in the same VPC
- Prefer private subnets for both ECS tasks and RDS
- Use a load balancer for public traffic instead of exposing tasks directly
- Restrict the RDS security group to the ECS task security group
- Keep `DATABASE_SSL=true` for RDS traffic
- If you share the ALB with the MongoDB deployment, use a separate target group and distinct host or path rule for the SQL service
- IAM setup can remain the same as long as the existing task execution role already has access to the SQL image repository, log group, and referenced secrets

## 6. Local-to-Prod Switching

The application now switches database targets entirely through environment variables.

Examples:

- Local Docker PostgreSQL:

    ```text
    DATABASE_URL=postgresql://postgres:password@localhost:5432/users
    DATABASE_SSL=false
    DATABASE_SSL_REJECT_UNAUTHORIZED=true
    ```

- Amazon RDS PostgreSQL 18:

    ```text
    DATABASE_URL=postgresql://app_user:<password>@users-posts-db-sql.xxxxxxxxxxxx.us-east-1.rds.amazonaws.com:5432/users
    DATABASE_SSL=true
    DATABASE_SSL_REJECT_UNAUTHORIZED=true
    ```

No code changes are required to move between local and production databases.

## 7. Recommended Deployment Sequence

1. Provision RDS PostgreSQL 18.
2. Create or update the SQL-specific Secrets Manager entries and ECS config.
3. Build and push the SQL API image to ECR.
4. Run schema initialization against the target database.
5. Deploy or update the SQL ECS service on Fargate.
6. Verify `/health`, `/api-docs`, `/users`, and `/posts`.

If you are already running the MongoDB version in AWS, add one extra check before rollout:

- confirm that the SQL service name, target group, and ECR repository all use the distinct `-sql` naming you chose
- confirm that the SQL service points to RDS and not to any MongoDB-era secrets or environment variables

## Operational Notes

- This project assumes PostgreSQL 18 because the schema uses native `uuidv7()` defaults.
- If you deploy to an older PostgreSQL major version, schema initialization will fail.
- Keep the RDS engine version pinned to PostgreSQL 18 or later.
- Separate naming is strongly recommended anywhere the SQL and MongoDB deployments would otherwise reuse the same runtime identifier, image, service, or target group.
