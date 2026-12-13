import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const cf = fileURLToPath(new URL("./bin/cf", import.meta.resolve("cf/package.json")));
const runCf = (...args) => execFileSync(process.execPath, [cf, ...args], { stdio: "inherit" });

runCf("build");

const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const legacy = readJson("../../wrangler.jsonc");
const output = "./.cloudflare/output/v1/";
const worker = `${output}workers/default/`;
const builtConfig = readJson(`${worker}worker.config.json`);

assert.equal(readJson(`${output}config.json`).settings.accountId, legacy.account_id);
assert.equal(builtConfig.name, legacy.name);
assert.equal(builtConfig.compatibilityDate, legacy.compatibility_date);
assert.equal(builtConfig.workersDev, legacy.workers_dev);
assert.equal(builtConfig.previewUrls, legacy.preview_urls);
assert.deepEqual(builtConfig.domains, legacy.routes.filter((route) => route.custom_domain).map((route) => route.pattern));
assert.equal(builtConfig.assets.htmlHandling, legacy.assets.html_handling);
assert.equal(builtConfig.assets.notFoundHandling, legacy.assets.not_found_handling);

const source = fileURLToPath(new URL(`../../${legacy.assets.directory}/`, import.meta.url));
const assets = fileURLToPath(new URL(`${worker}assets/`, import.meta.url));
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

console.log(`Verified Worker settings and ${files.length} static assets against the production configuration and Astro build.`);

runCf("deploy", "--prebuilt", "--dry-run");
