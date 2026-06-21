# Enlaye Web App - Setup instruction

## 1. Configuration files

Copy contents of the `.env` file from the bottom of [Notion page](https://www.notion.so/enlaye/Tech-Sprint-Management-Thaumatec-24890644d524802fa368d92386a755e5) into new file and add following line:

```sh
DATABASE_URL="postgres://postgres:enlaye@localhost:5432/enlaye-dev"
```

After creating `.env` file, run installation command:

```sh
npm install
```

## 2. Running a local PostgreSQL instance

Two options are available, either with Docker (Linux, Windows) or with Homebrew on MacOS.

#### Docker

1. Make sure to have [Docker](https://www.docker.com/products/docker-desktop/) installed and running.
2. Open up your cmd and run this command:

> [!NOTE]
> Syntax of commands might differ, depending on your OS

```sh
docker run --name postgres-db -e POSTGRES_PASSWORD=enlaye -e POSTGRES_USER=postgres -e POSTGRES_DB=enlaye-dev -p 5432:5432 -d postgres
```

3. If you already have this installed and setup, you can run this container using (if it is not already running):

```sh
docker start postgres-db
```

#### MacOS

Install PostgreSQL locally.

```sh
brew install postgresql@17
brew link postgresql@17
brew services start postgresql@17
```

Connect to the server using:

```sh
psql postgres
```

Create the database:

```sql
CREATE DATABASE "enlaye-dev";
```

Set the timezone to UTC (required for correct timestamp handling):

```sh
psql postgres -c "ALTER SYSTEM SET timezone = 'UTC'; SELECT pg_reload_conf();"
```

## 3. Setup the Database

```sh
npm run db:seed:dev
```

More details about how to manage the database can be found in [database.md](/docs/database.md).

## 4. Running the app

You can start the app using `npm run dev` command or using VSCode's **Tasks** - search for _Tasks: Run Task_ > _dev_.

There is a very nice GUI for Database called `Drizzle Studio`, you can access it using `npx drizzle-kit studio`
