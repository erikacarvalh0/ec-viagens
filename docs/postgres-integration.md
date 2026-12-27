# PostgreSQL integration testing

CI provisions a disposable PostgreSQL 16 service, applies the versioned
migrations with `prisma migrate deploy`, checks that the result matches the
Prisma schema, and runs every test in `src/integration`. A new database test
placed there runs in CI without changing the workflow.

Tests that need the database are skipped unless `RUN_POSTGRES_INTEGRATION=1`,
so `npm test` never touches one.
