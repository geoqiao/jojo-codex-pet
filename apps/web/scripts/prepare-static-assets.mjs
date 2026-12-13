import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/** @type {import("astro").AstroIntegration} */
export default {
  name: "pixelstand-static-assets",
  hooks: {
    "astro:config:setup": ({ command }) => {
      if (command !== "build") return;

      // cf invokes Astro directly, so asset generation belongs in the Astro build.
      const catalog = fileURLToPath(new URL("../../../packages/catalog/", import.meta.url));
      execFileSync("bun", ["run", "--cwd", catalog, "export"], { stdio: "inherit" });
      for (const script of ["generate-card-images.mjs", "generate-pet-motion.mjs"]) {
        execFileSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url))], { stdio: "inherit" });
      }
    },
  },
};
