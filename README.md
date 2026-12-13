# JoJo Codex Pet

- **Status**: maintenance (non-commercial open-source portfolio)

[简体中文](docs/zh-CN/README.md)

An unofficial, non-commercial, advertisement-free collection of JoJo-themed animated companions for Codex. Each named character and Stand has an independent pet identity in the public Part-by-Part gallery; completed V2 packages are installed one pet at a time.

> Public release status: all 36 headline pets across Parts 1–9 have validated Codex Pet V2 packages and are released for independent installation.

## Headline scope

- Parts 1–9 protagonists and principal antagonists
- Character pets and Stand pets remain separate
- Persistent named Stand forms become separate pets
- Ability modes remain animation cues rather than separate pets
- Part 9's principal-antagonist slot stays unassigned while the story is ongoing

The approved launch roster contains 36 pets across three quality-gated waves. See [the complete roster](docs/headline-roster.md), [Wave 1 progress](docs/wave-1-status.md), the [Wave 1 Parts 1–2 animation review](docs/visual/wave-1-animation-review/README.md), [Wave 2 progress](docs/wave-2-status.md), the [complete 15-pet Wave 2 animation review](docs/visual/wave-2-animation-review/README.md), and the [Tusk ACT3 release review](docs/visual/wave-3-tusk-act-3-review/README.md).

## Gallery

The canonical production site is the [JoJo Codex Pet gallery](https://pixelstand.geoqiao.me/), deployed as pure static assets on Cloudflare Workers. English is the default language and Simplified Chinese is available.

Primary sections:

- Gallery
- Parts
- Roster
- Install
- Contribute

The site is completely static, collects no analytics or usage counters, creates no visitor identifiers, retains no cookies or logs, and renders no ad units.

## Install a released pet

Every method installs only the selected pet. Choose any of the 36 released stable IDs on the site's [Install page](https://pixelstand.geoqiao.me/install/). After installation, open Codex **Settings → Pets**, choose **Refresh**, then select the pet.

```bash
curl -fsSL https://pixelstand.geoqiao.me/install.sh | bash -s -- part-03-jotaro-kujo
```

```bash
npx --yes --package=github:geoqiao/jojo-codex-pet jojo-codex-pet part-03-jotaro-kujo
```

Windows PowerShell and the official `codex://pets/install` action are available on the site's Install and released-pet detail pages.

## Codex pet contract

This catalog accepts only Codex pet v2 packages. A released pet must include:

- an 8-column by 11-row validated spritesheet
- all nine standard animation rows
- all 16 look directions
- `spriteVersionNumber: 2`
- deterministic and visual QA evidence

The primary install action installs only the selected pet. Pair and Part installation are explicit secondary actions.

## Repository layout

```text
apps/web/          Astro gallery
apps/counter-api/  Minimal first-party aggregate view counter
packages/catalog/  Typed bilingual Part and pet catalog
docs/              Roster, decisions, and visual reviews
pets/              QA-passed v2 packages; catalog status controls public release
```

## Development

Requirements: Node.js 22.13+ and Bun 1.3.13.

```bash
bun install --frozen-lockfile
bun run check
bun run build
bun run dev
```

To build a local production candidate, use a clean `main` that exactly matches `origin/main`:

```bash
bun run production:build
```

See [ADR 0033](docs/adr/0033-deploy-production-only-from-main.md) for the release and rollback boundary.

### Cloudflare Workers

Use Node.js 24.22 or later in the Node 24 series and Bun 1.3.13. From the repository root, run:

```bash
bun install --frozen-lockfile
bun run build
bun run site:validate
bun run cloudflare:dry-run
```

Run `cf` with Node from `apps/web`. Both `bun run build` and `cf build` run Astro, which prepares the catalog, card images, and motion assets before generating `apps/web/dist`. Cloudflare packages that directory into `apps/web/.cloudflare/output/v1/`. The dry run compares the packaged bytes with the Astro output before passing that output to `cf deploy --prebuilt --dry-run`.

Production deploys via Cloudflare Workers Builds from `main`, with `apps/web` as the build root. `apps/web/cloudflare.config.ts` defines the Worker and `apps/web/wrangler.config.ts` points the local Cloudflare runtime to the static assets. Workers Builds runs `bun run cloudflare:build` and deploys the prebuilt output from the same commit. `cf dev` starts Astro's development server. To test Cloudflare's static routing locally, run `wrangler dev --local` from `apps/web` after building.

## Contributing

Wave 1 passed its quality gate, so JoJo-only Expansion Pet pull requests are now open. See [CONTRIBUTING.md](CONTRIBUTING.md) for the V2 and licensing requirements.

## Licensing

Project Code is MIT licensed. JoJo character identities and fan materials are excluded from the MIT grant. Read [FAN-ASSET-NOTICE.md](FAN-ASSET-NOTICE.md) before using or contributing artwork.
