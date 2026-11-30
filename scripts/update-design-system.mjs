// Rebuilds vendor/erikacarvalho-react-1.0.0.tgz from a pinned ECDS v1 revision.
// Run `npm install` afterwards and commit the tarball with package-lock.json.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DS_REPOSITORY = "https://github.com/erikacarvalh0/erikacarvalho-ds-v1.git";
const DS_REVISION = "44d8e569c620a1fced6be778775c7e28d0f06423";
const TARGET = join(process.cwd(), "vendor", "erikacarvalho-react-1.0.0.tgz");

const temp = mkdtempSync(join(tmpdir(), "ecds-v1-"));
const run = (command, args) => execFileSync(command, args, { cwd: temp, stdio: "inherit" });

try {
  run("git", ["init", "--quiet"]);
  run("git", ["fetch", "--depth", "1", DS_REPOSITORY, DS_REVISION]);
  run("git", ["checkout", "--detach", "FETCH_HEAD"]);
  run("yarn", ["install", "--frozen-lockfile", "--production=false"]);
  run("npm", ["pack"]);
  const packs = readdirSync(temp).filter((name) => name.endsWith(".tgz"));
  if (packs.length !== 1) throw new Error("Expected exactly one package tarball.");
  copyFileSync(join(temp, packs[0]), TARGET);
  const sha256 = createHash("sha256").update(readFileSync(TARGET)).digest("hex");
  console.log(`Updated ${TARGET} from ${DS_REVISION} (sha256 ${sha256}).`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
