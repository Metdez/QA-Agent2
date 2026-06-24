# Databases

The app relies on a few data sources.

- Our main transactional relational PostgreSQL database,
  - a local instance for development purposes,
  - A Neon instance for the production app.
- Document base,
  - S3 file structure is used as the source of truth,
  - To be usable in RAG, vectors of those documents are also stored in S3 and accessible through the APIs we created. Their output is stored in our PostgreSQL for each user interaction, in a denormalized manner.
- AWS DynamoDB has been used for automations (they should also be migrated to our main database in the future),
- S3 has also been used for automation results,
- Clerk is used as the source of truth for users and organization membership management.
- PostHog is collecting usage analytics

## Main database

[Drizzle ORM](https://orm.drizzle.team/) is used to interact with the database. It's setup in [db.ts](/src/db/db.ts).

In terms of schema definition ([documentation](https://orm.drizzle.team/docs/migrations)), the strategy we use is codebase first: this repo is the source of truth for the database schema. Table declarations are in [schema.ts](/src/db/schema.ts).

Available scripts:

- `npm run db:generate` - generate a DB migration (in `/drizzle/`) between the last db state snapshot (stored in `/drizzle/meta`) and the current [schema.ts](/src/db/schema.ts).
- `npm run db:migrate` - apply the migration(s), upgrading the database schema
- `npm run db:studio` - run a great web GUI to explore the database

### Migrations workflow recommendations

1. Edit [schema.ts](/src/db/schema.ts),
2. generate a migration,
3. review the generated sql migration, make manual adjustments if necessary,
4. apply the migration,
5. test your changes,
6. Commit both the updated schema file and the generated migration files.
