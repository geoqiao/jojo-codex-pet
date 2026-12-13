import { defineWranglerConfig } from "wrangler/experimental-config";

export default defineWranglerConfig({
	// The root build prepares catalog exports and generated images before packaging.
	assetsDirectory: "../web/dist",
});
