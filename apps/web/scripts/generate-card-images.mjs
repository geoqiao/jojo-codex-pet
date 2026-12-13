import { createHash, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { extname, join, parse } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const publicDirectory = fileURLToPath(new URL("../public/", import.meta.url));
const cacheDirectory = fileURLToPath(new URL("../../../.work/card-images/", import.meta.url));
const assetDirectories = ["pilot-bases", "wave-1-bases", "wave-2-bases", "wave-3-bases"];
const responsiveVariants = [320, 480, 640];
const webp = { lossless: true, effort: 6 };
const variants = [
  ...responsiveVariants.map((width) => ({
    suffix: `-${width}`,
    resize: {
      width,
      height: width,
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
      kernel: sharp.kernel.nearest
    }
  })),
  {
    suffix: "",
    resize: {
      width: 640,
      height: 640,
      fit: "inside",
      kernel: sharp.kernel.nearest,
      withoutEnlargement: true
    }
  }
];

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const generatorHash = sha256(await readFile(new URL(import.meta.url)));
const encoder = {
  platform: process.platform,
  arch: process.arch,
  versions: Object.fromEntries(Object.entries(sharp.versions).sort(([a], [b]) => a.localeCompare(b, "en")))
};

const readManifest = async (path) => {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT" || error instanceof SyntaxError) return undefined;
    throw error;
  }
};

// Stage replacements outside public so a build cannot copy a temporary file into the site.
const writeAtomic = async (path, bytes) => {
  const temporary = join(cacheDirectory, `${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, bytes);
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
};

const generateCards = async (directory, file) => {
  const { name } = parse(file);
  // Hash the same bytes supplied to sharp, even if the source is edited during a build.
  const source = await readFile(join(publicDirectory, directory, file));
  const sourceHash = sha256(source);
  const manifestPath = join(cacheDirectory, directory, `${name}.json`);
  const manifest = await readManifest(manifestPath);

  const results = await Promise.all(variants.map(async ({ suffix, resize }) => {
    const output = join(publicDirectory, directory, `${name}-card${suffix}.webp`);
    const key = sha256(JSON.stringify({ sourceHash, resize, webp, generatorHash, encoder }));
    const cached = manifest?.[suffix];
    if (cached?.key === key) {
      const bytes = await readFile(output).catch((error) => {
        if (error.code === "ENOENT") return undefined;
        throw error;
      });
      if (bytes && sha256(bytes) === cached.hash) {
        return { suffix, key, hash: cached.hash, rebuilt: false };
      }
    }

    const bytes = await sharp(source).resize(resize).webp(webp).toBuffer();
    await writeAtomic(output, bytes);
    return { suffix, key, hash: sha256(bytes), rebuilt: true };
  }));

  const rebuilt = results.filter((result) => result.rebuilt).length;
  if (rebuilt) {
    const nextManifest = Object.fromEntries(results.map(({ suffix, key, hash }) => [suffix, { key, hash }]));
    await writeAtomic(manifestPath, JSON.stringify(nextManifest));
  }
  return rebuilt;
};

const counts = (await Promise.all(assetDirectories.map(async (directory) => {
  await mkdir(join(cacheDirectory, directory), { recursive: true });
  const files = await readdir(join(publicDirectory, directory));
  return Promise.all(files.filter((file) => extname(file) === ".png").map((file) => generateCards(directory, file)));
}))).flat();
const rebuilt = counts.reduce((total, count) => total + count, 0);
console.log(`Card WebP cache: rebuilt ${rebuilt}, reused ${counts.length * variants.length - rebuilt} (${counts.length} source images).`);
