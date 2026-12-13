# Gallery application

Astro 7 static gallery for JoJo Codex Pet. The English routes are unprefixed; Simplified Chinese routes live under `/zh-CN/`.

Run commands from the monorepo root:

```bash
bun run dev
bun run check
bun run build
```

The root build exports the validated pet IDs and stages the same-origin PHP view-counter endpoint before Astro generates the production site.

To enable WebMCP in an origin trial, set `WEBMCP_ORIGIN_TRIAL_TOKEN` to the token for the site origin when building the static site. Leave it unset to omit the origin-trial meta tag.

## Browser support policy

The gallery targets current stable Chrome, Edge, Firefox, and Safari, including iOS Safari. Static pet pages and installation instructions remain readable without JavaScript. Enhanced interactions use capability detection where needed, and decorative effects may degrade gracefully. Verification records identify the browsers actually tested.
