import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("locked dependency installs", () => {
  it("commits the npm lockfile", () => {
    expect(existsSync("package-lock.json")).toBe(true);
  });

  it("installs workflow dependencies with npm ci", () => {
    const workflows = readdirSync(".github/workflows").filter((name) => name.endsWith(".yml"));
    expect(workflows.length).toBeGreaterThan(0);
    for (const name of workflows) {
      const workflow = readFileSync(`.github/workflows/${name}`, "utf8");
      expect(workflow, name).not.toMatch(/\bnpm install\b/);
      expect(workflow, name).not.toContain("--no-package-lock");
    }
  });

  it("pins the pre-release Auth.js version exactly", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    expect(pkg.dependencies["next-auth"]).toMatch(/^\d+\.\d+\.\d+-beta\.\d+$/);
  });
});

describe("design system dependency", () => {
  it("installs ECDS from the vendored tarball through package.json", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    expect(pkg.dependencies["@erikacarvalho/react"]).toBe("file:vendor/erikacarvalho-react-1.0.0.tgz");
    expect(existsSync("vendor/erikacarvalho-react-1.0.0.tgz")).toBe(true);
    expect(pkg.scripts["setup:ds"]).toBeUndefined();
  });
});
