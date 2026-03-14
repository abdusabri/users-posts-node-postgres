# Database Schema Diagram

This diagram reflects the PostgreSQL schema defined in `src/db/schema.ts`.

```mermaid
erDiagram
    users ||--o{ posts : authors
    users ||--o{ user_favorite_foods : has
    users ||--o{ user_hobbies : has

    users {
        uuid id PK "default uuidv7()"
        varchar name
        varchar email UK
        text password_hash
        timestamptz created_at
        timestamptz updated_at
    }

    posts {
        uuid id PK "default uuidv7()"
        varchar title UK
        text content
        uuid author_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    user_favorite_foods {
        uuid id PK "default uuidv7()"
        uuid user_id FK
        varchar name
        integer position
        timestamptz created_at
    }

    user_hobbies {
        uuid id PK "default uuidv7()"
        uuid user_id FK
        varchar name
        integer frequency_per_week
        integer position
        timestamptz created_at
    }
```

## Constraints

-   `users.email` is unique.
-   `posts.title` is unique.
-   `posts.author_id` references `users.id` with `ON DELETE CASCADE`.
-   `user_favorite_foods.user_id` references `users.id` with `ON DELETE CASCADE`.
-   `user_hobbies.user_id` references `users.id` with `ON DELETE CASCADE`.
-   `user_favorite_foods` has unique constraints on `(user_id, name)` and `(user_id, position)`.
-   `user_hobbies` has unique constraints on `(user_id, name)` and `(user_id, position)`.
-   `user_hobbies.frequency_per_week` is constrained to values greater than or equal to `1` in the database initialization SQL.

## Ordering model

-   `position` preserves the original order of `favoriteFoods` and `hobbies` when arrays are stored as related rows.
-   Reads sort by `position ASC` so API responses keep the same order users submitted.

## Detailed Diagram

```mermaid
flowchart TD
    users["users\nPK id uuidv7\nname varchar(100)\nemail varchar(320) UNIQUE\npassword_hash text\ncreated_at timestamptz\nupdated_at timestamptz"]

    posts["posts\nPK id uuidv7\nUNIQUE title\ncontent text\nFK author_id -> users.id\ncreated_at timestamptz\nupdated_at timestamptz"]

    favoriteFoods["user_favorite_foods\nPK id uuidv7\nFK user_id -> users.id\nname varchar(50)\nposition integer\ncreated_at timestamptz"]

    hobbies["user_hobbies\nPK id uuidv7\nFK user_id -> users.id\nname varchar(100)\nfrequency_per_week integer\nposition integer\ncreated_at timestamptz"]

    users -->|"1 to many\nauthor_id\nON DELETE CASCADE"| posts
    users -->|"1 to many\nuser_id\nON DELETE CASCADE"| favoriteFoods
    users -->|"1 to many\nuser_id\nON DELETE CASCADE"| hobbies

    postsIdx[("INDEX\nposts_author_id_idx")]
    favoriteFoodsIdx[("INDEX\nuser_favorite_foods_user_id_idx")]
    hobbiesIdx[("INDEX\nuser_hobbies_user_id_idx")]

    favoriteFoodsUniqueName{{"UNIQUE\n(user_id, name)"}}
    favoriteFoodsUniquePosition{{"UNIQUE\n(user_id, position)"}}

    hobbiesUniqueName{{"UNIQUE\n(user_id, name)"}}
    hobbiesUniquePosition{{"UNIQUE\n(user_id, position)"}}
    hobbiesCheck{{"CHECK\nfrequency_per_week >= 1"}}

    posts -.-> postsIdx
    favoriteFoods -.-> favoriteFoodsIdx
    favoriteFoods -.-> favoriteFoodsUniqueName
    favoriteFoods -.-> favoriteFoodsUniquePosition
    hobbies -.-> hobbiesIdx
    hobbies -.-> hobbiesUniqueName
    hobbies -.-> hobbiesUniquePosition
    hobbies -.-> hobbiesCheck
```

## Visual Notes

-   Dashed links point from a table to supporting indexes or constraints.
-   Arrows from `users` to child tables show the foreign keys and the `ON DELETE CASCADE` behavior.
-   The unique `position` constraints guarantee each user has one stable slot per related row list.
