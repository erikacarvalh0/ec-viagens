# Prisma schema CI

A dedicated GitHub Actions workflow validates the Prisma schema on pushes to main and pull requests. The Prisma Schema Check validates the schema independently of the PostgreSQL Integration workflow, which runs database integration tests. Production migrations remain a separate deployment operation.
