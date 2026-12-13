import { defineConfig } from "cf/config";

export default defineConfig({
	accountId: "4c7b6a86dbcbd91469298d396009cccf",
	worker: {
		name: "pixelstand",
		compatibilityDate: "2026-10-01",
		workersDev: false,
		previewUrls: false,
		assets: {
			htmlHandling: "auto-trailing-slash",
			notFoundHandling: "404-page",
		},
		domains: [
			"pixelstand.geoqiao.me",
		],
	},
});
