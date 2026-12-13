# ADR 0033: Deploy production only from main

Cloudflare Workers Builds publishes `pixelstand.geoqiao.me` from the `main` branch. The production deploy command checks that the branch is `main` and that the checkout matches the commit supplied by Workers Builds. It deploys the Cloudflare Build Output created by that checkout. GitHub CI may build and dry-run changes on pull requests.

For a local production candidate, `bun run production:build` requires a clean local `main` whose HEAD exactly matches `origin/main`. Record the Git commit and the active and previous Cloudflare version IDs when releasing. Cloudflare Workers can roll back to the preceding version if a release fails its production checks.
