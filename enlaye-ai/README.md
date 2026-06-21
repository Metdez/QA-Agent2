# enlaye-ai

This is the Python monorepo for most of Enlaye's Python things.
It uses [`uv`](https://docs.astral.sh/uv): _an extremely fast Python package and project manager, written in Rust_.

It's a workspace with dependencies between modules.

```mermaid
flowchart TD
    core[core]
    api[api]
    docproc[document-processing]

    api --> core
    docproc --> core
```

Install `uv` with:

```sh
brew install uv
```

### Database

For development, you can use a local PostgreSQL instances. To set it up, use the CLI client, create the database, switch to it, and enable `pg_vector`.

```sh
psql postgres
CREATE DATABASE "enlaye-ai";
\c enlaye-ai
CREATE EXTENSION vector;
```

The codebase uses `sqlalchemy` and `alembic` to manage database schema and migrations.

- Applying migrations to your database:
  ```
  uv run alembic upgrade head
  ```
- Generating a migration when the schema changes:
  ```
  uv run alembic revision --autogenerate
  ```

### Resources

- [UV workspaces](https://docs.astral.sh/uv/concepts/projects/workspaces/)
- [UV Lambda support](https://docs.astral.sh/uv/guides/integration/aws-lambda/#workspace-support)
- [UV Docker](https://docs.astral.sh/uv/guides/integration/docker/)
