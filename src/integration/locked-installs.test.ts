import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Design-system workflows install an external package and are handled separately.
const EXEMPT = new Set(["ecds-app-build.yml", "ecds-v1-preview.yml"]);

describe("locked dependency installs", () => {
  it("commits the npm lockfile", () => {
    expect(existsSync("package-lock.json")).toBe(true);
  });

  it("installs workflow dependencies with npm ci", () => {
    const workflows = readdirSync(".github/workflows").filter((name) => name.endsWith(".yml") && !EXEMPT.has(name));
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
