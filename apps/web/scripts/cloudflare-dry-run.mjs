import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const cf = fileURLToPath(new URL("./bin/cf", import.meta.resolve("cf/package.json")));
const runCf = (...args) => execFileSync(process.execPath, [cf, ...args], { stdio: "inherit" });

runCf("build");

const source = fileURLToPath(new URL("../dist/", import.meta.url));
const assets = fileURLToPath(new URL("../.cloudflare/output/v1/workers/default/assets/", import.meta.url));
const listFiles = (directory) => readdirSync(directory, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(directory, join(entry.parentPath, entry.name)))
  .sort();

const files = listFiles(source);
assert.ok(files.includes("404.html"), "Expected the custom 404 page in the static build");
assert.deepEqual(listFiles(assets), files, "Cloudflare asset paths differ from the Astro build");
for (const file of files) {
  assert.ok(readFileSync(join(assets, file)).equals(readFileSync(join(source, file))), `Cloudflare asset bytes differ: ${file}`);
}

console.log(`Verified ${files.length} Cloudflare static assets against the Astro build.`);

runCf("deploy", "--prebuilt", "--dry-run");
