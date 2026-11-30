import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("PostgreSQL migration integration workflow", () => {
 const workflow = readFileSync(".github/workflows/postgres-integration.yml", "utf8");
 it("deploys versioned migrations instead of pushing the schema", () => {
  expect(workflow).toContain("npx prisma migrate deploy");
  expect(workflow).not.toContain("npx prisma db push");
 });
 it("detects schema drift against Prisma after applying migrations", () => {
  expect(workflow).toContain("prisma migrate diff");
  expect(workflow).toContain("--from-url");
  expect(workflow).toContain("--to-schema-datamodel");
  expect(workflow).toContain("--exit-code");
 });
 it("runs the PostgreSQL-backed integration suites", () => {
  const command = workflow.split("\n").find((line) => line.includes("npx vitest run")) ?? "";
  for (const suite of ["postgres", "trip-membership", "payment-lifecycle"]) {
   expect(command).toContain(`src/integration/${suite}.test.ts`);
  }
 });
});
