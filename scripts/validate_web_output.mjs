import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../apps/web/dist/", import.meta.url));

if (!existsSync(dist)) {
  throw new Error("apps/web/dist is missing; run bun run build first");
}

const walk = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = join(directory, entry.name);
  return entry.isDirectory() ? walk(path) : [path];
});

const outputFiles = walk(dist);
const allHtmlFiles = outputFiles.filter((path) => path.endsWith(".html"));
const notFoundFile = join(dist, "404.html");
// 404.html is a custom error page: it is validated separately and never listed in the sitemap.
const htmlFiles = allHtmlFiles.filter((path) => path !== notFoundFile);
const failures = [];
const hasSiteAuthor = (site) => site?.author?.["@type"] === "Person"
  && site.author["@id"] === "https://geoqiao.me/#person"
  && site.author.name === "Geo Qiao"
  && site.author.url === "https://geoqiao.me";
const titles = new Map();
const descriptions = new Map();

const expect = (condition, message) => {
  if (!condition) failures.push(message);
};

expect(htmlFiles.length === 82, `expected 82 HTML files, found ${htmlFiles.length}`);
expect(existsSync(notFoundFile), "missing 404.html");
expect(!existsSync(join(dist, "api/actions.php")), "legacy PHP action endpoint must not be staged in static dist");
expect(!existsSync(join(dist, "api/views.php")), "legacy PHP view endpoint must not be staged in static dist");

const releasedIdsPath = join(dist, "api/released-pet-ids.json");
expect(existsSync(releasedIdsPath), "missing released-pet action allowlist");
let releasedIds = [];
if (existsSync(releasedIdsPath)) {
  const parsedReleasedIds = JSON.parse(readFileSync(releasedIdsPath, "utf8"));
  expect(Array.isArray(parsedReleasedIds), "released-pet action allowlist must be an array");
  if (Array.isArray(parsedReleasedIds)) releasedIds = parsedReleasedIds;
  expect(releasedIds.length === 36, `expected 36 released action IDs, found ${releasedIds.length}`);
}

const editorialProfileIds = new Set([
  "part-03-jotaro-kujo",
  "part-03-star-platinum",
  "part-03-dio",
  "part-03-the-world",
  "part-07-tusk-act-1",
  "part-07-tusk-act-2",
  "part-07-tusk-act-3",
  "part-07-tusk-act-4"
]);
const profileBodies = new Map();

const extract = (html, pattern) => html.match(pattern)?.[1]?.trim();

const webpDimensions = (path) => {
  const data = readFileSync(path);
  if (data.length < 30 || data.toString("ascii", 0, 4) !== "RIFF" || data.toString("ascii", 8, 12) !== "WEBP") {
    return undefined;
  }

  for (let offset = 12; offset + 8 <= data.length;) {
    const chunk = data.toString("ascii", offset, offset + 4);
    const size = data.readUInt32LE(offset + 4);
    const payload = offset + 8;
    if (chunk === "VP8X" && payload + 10 <= data.length) {
      return [data.readUIntLE(payload + 4, 3) + 1, data.readUIntLE(payload + 7, 3) + 1];
    }
    if (chunk === "VP8L" && payload + 5 <= data.length && data[payload] === 0x2f) {
      const bits = data.readUInt32LE(payload + 1);
      return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
    }
    offset = payload + size + (size % 2);
  }

  return undefined;
};

const cssLengthAt = (length, viewport) => {
  const pixels = length.match(/^([\d.]+)px$/);
  if (pixels) return Number(pixels[1]);

  const calculation = length.match(/^calc\(([\d.]+)vw\s*-\s*([\d.]+)px\)$/);
  if (calculation) return viewport * Number(calculation[1]) / 100 - Number(calculation[2]);
  return Number.NaN;
};

const sourceSizeAt = (sizes, viewport) => {
  for (const clause of sizes.split(",").map((part) => part.trim())) {
    const conditional = clause.match(/^\(max-width:\s*([\d.]+)px\)\s+(.+)$/);
    if (conditional) {
      if (viewport <= Number(conditional[1])) return cssLengthAt(conditional[2], viewport);
      continue;
    }
    return cssLengthAt(clause, viewport);
  }
  return Number.NaN;
};

// Up to 640px the gallery shows compact two-column cards whose art fills 90% of the card.
const renderedCardImageWidth = (viewport) => {
  const shellWidth = viewport <= 800 ? viewport - 20 : Math.min(1480, viewport - 32);
  const compact = viewport <= 640;
  const columns = viewport <= 840 ? 2 : viewport <= 1180 ? 3 : 4;
  const gap = compact ? 12 : 26;
  const cardWidth = (shellWidth - gap * (columns - 1)) / columns;
  return compact ? 0.9 * (cardWidth - 6) : Math.min(330, 0.92 * (cardWidth - 6));
};

const responsiveViewports = [
  320, 360, 384, 385, 390, 539, 540, 541, 600, 639, 640, 641, 775, 776, 799, 800, 801,
  839, 840, 841, 900, 1178, 1179, 1180, 1181, 1456, 1512, 1513, 1600
];

const routeFor = (file) => {
  const path = relative(dist, file).split(sep).join("/");
  if (path === "index.html") return "/";
  if (path.endsWith("/index.html")) return `/${path.slice(0, -"index.html".length)}`;
  return `/${path}`;
};

expect(htmlFiles.length === 82, `expected exactly 82 HTML files, found ${htmlFiles.length}`);
const sitemapPath = join(dist, "sitemap-0.xml");
expect(existsSync(sitemapPath), "sitemap-0.xml is missing");
if (existsSync(sitemapPath)) {
  const sitemap = readFileSync(sitemapPath, "utf8");
  const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const sitemapRoutes = new Set(sitemapUrls.map((url) => new URL(url).pathname));
  const htmlRoutes = new Set(htmlFiles.map(routeFor));
  expect(sitemapUrls.length === 82, `expected exactly 82 sitemap URLs, found ${sitemapUrls.length}`);
  expect(sitemapRoutes.size === 82, `expected 82 unique sitemap URLs, found ${sitemapRoutes.size}`);
  const sitemapEntries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)];
  for (const [, entry] of sitemapEntries) {
    const dates = [...entry.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((match) => match[1]);
    const date = new Date(dates[0] ?? "");
    expect(
      dates.length === 1 && Number.isFinite(date.getTime()) && date.toISOString() === dates[0],
      `expected one valid ISO lastmod for ${entry.match(/<loc>([^<]+)<\/loc>/)?.[1]}`
    );
  }
  expect(htmlRoutes.size === 82, `expected 82 unique HTML routes, found ${htmlRoutes.size}`);
  expect([...htmlRoutes].every((route) => sitemapRoutes.has(route)), "HTML routes and sitemap URLs do not match");
}

const cssOutput = outputFiles
  .filter((path) => path.endsWith(".css"))
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");
expect(
  /\.motion-stage\s+\.motion-static[^,{]*\{[^}]*image-rendering:\s*pixelated/.test(cssOutput),
  "built Gallery card CSS is missing pixelated rendering"
);

for (const file of htmlFiles) {
  const route = routeFor(file);
  const html = readFileSync(file, "utf8");
  const locale = route.startsWith("/zh-CN/") || route === "/zh-CN/" ? "zh-CN" : "en";
  const canonical = extract(html, /<link rel="canonical" href="([^"]+)"/);
  const title = extract(html, /<title>([\s\S]*?)<\/title>/);
  const description = extract(html, /<meta name="description" content="([^"]+)"/);
  const alternates = Object.fromEntries(
    [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)]
      .map((match) => [match[1], match[2]])
  );

  expect(/<a\b[^>]*href="https:\/\/geoqiao\.me"[^>]*>Built by Geo Qiao<\/a>/.test(html), `${route}: missing site credit`);
  expect(Boolean(canonical), `${route}: missing canonical`);
  expect(Boolean(title), `${route}: missing title`);
  expect(Boolean(description), `${route}: missing meta description`);
  expect(Boolean(alternates.en), `${route}: missing hreflang=en`);
  expect(Boolean(alternates["zh-CN"]), `${route}: missing hreflang=zh-CN`);
  expect(Boolean(alternates["x-default"]), `${route}: missing hreflang=x-default`);

  if (canonical) {
    const canonicalUrl = new URL(canonical);
    const enPath = canonicalUrl.pathname.startsWith("/zh-CN/")
      ? canonicalUrl.pathname.slice("/zh-CN".length)
      : canonicalUrl.pathname === "/zh-CN/" ? "/" : canonicalUrl.pathname;
    const zhPath = enPath === "/" ? "/zh-CN/" : `/zh-CN${enPath}`;
    expect(alternates.en === `https://pixelstand.geoqiao.me${enPath}`, `${route}: incorrect en alternate`);
    expect(alternates["zh-CN"] === `https://pixelstand.geoqiao.me${zhPath}`, `${route}: incorrect zh-CN alternate`);
    expect(alternates["x-default"] === `https://pixelstand.geoqiao.me${enPath}`, `${route}: incorrect x-default alternate`);
  }

  expect(html.includes('<meta property="og:site_name" content="JoJo Codex Pet">'), `${route}: missing og:site_name`);
  expect(/<meta property="og:image" content="https:\/\/pixelstand\.geoqiao\.me\/[^"]+">/.test(html), `${route}: missing absolute og:image`);
  expect(html.includes('<meta name="twitter:card" content="summary_large_image">'), `${route}: missing Twitter card`);
  expect(html.includes('<meta name="google-site-verification" content="tfvOJaUir_p6nethyb3vLwlTubhjqdMXfPyPLjA71_s">'), `${route}: missing Google site verification`);
  expect(!html.includes("data-spoiler-card"), `${route}: spoiler card marker still present`);
  expect(!html.includes("spoiler-cover"), `${route}: spoiler cover still present`);

  if (route.includes("/pets/")) {
    const titleKey = `${locale}:${title}`;
    const descriptionKey = `${locale}:${description}`;
    if (titles.has(titleKey)) failures.push(`${route}: duplicate title with ${titles.get(titleKey)}`);
    else titles.set(titleKey, route);
    if (descriptions.has(descriptionKey)) failures.push(`${route}: duplicate description with ${descriptions.get(descriptionKey)}`);
    else descriptions.set(descriptionKey, route);
  }
}

const checkedSizes = new Set();

for (const route of ["/", "/zh-CN/"]) {
  const file = route === "/" ? join(dist, "index.html") : join(dist, "zh-CN/index.html");
  const html = readFileSync(file, "utf8");
  const cards = [...html.matchAll(/<article[\s\S]*?<\/article>/g)].map((match) => match[0]);
  const roster = new Map();

  for (const card of cards) {
    const id = extract(card, /data-pet-id="([^"]+)"/);
    const status = extract(card, /data-status="([^"]+)"/);
    if (id) roster.set(id, { status, card });
  }

  const released = [...roster.entries()].filter(([, item]) => item.status === "released");
  expect(roster.size === 36, `${route}: expected 36 unique cards, found ${roster.size}`);
  expect(released.length === 36, `${route}: expected 36 released cards, found ${released.length}`);
  for (const [id, item] of roster) {
    const src = extract(item.card, /<img src="([^"]+)"/);
    const srcset = extract(item.card, /srcset="([^"]+)"/);
    const sizes = extract(item.card, /sizes="([^"]+)"/);
    const alt = extract(item.card, /\salt="([^"]*)"/);
    const name = extract(item.card, /<h3[^>]*>([\s\S]*?)<\/h3>/);
    const part = extract(item.card, /data-part="part-([0-9]{2})"/);
    const expectedAlt = name && part
      ? route === "/"
        ? `${name}, Part ${Number(part)} pixel Codex pet`
        : `${name}，JoJo 第 ${Number(part)} 部像素 Codex 宠物`
      : undefined;
    expect(Boolean(src), `${route}: pet ${id} has no image`);
    expect(src?.endsWith("-card.webp"), `${route}: pet ${id} is not using the 640px detail/fallback WebP`);
    expect(Boolean(alt), `${route}: pet ${id} has an empty alt`);
    expect(Boolean(expectedAlt && alt === expectedAlt), `${route}: pet ${id} has an incorrect localized name/Part alt`);
    expect(item.card.includes('width="640" height="640"'), `${route}: pet ${id} is missing intrinsic dimensions`);
    expect(item.card.includes('loading="lazy"'), `${route}: pet ${id} is missing lazy loading`);
    expect(item.card.includes('decoding="async"'), `${route}: pet ${id} is missing async decoding`);
    expect(Boolean(sizes), `${route}: pet ${id} is missing responsive sizes`);

    if (sizes && !checkedSizes.has(sizes)) {
      checkedSizes.add(sizes);
      for (const viewport of responsiveViewports) {
        const declaredWidth = sourceSizeAt(sizes, viewport);
        const renderedWidth = renderedCardImageWidth(viewport);
        expect(Number.isFinite(declaredWidth), `${route}: pet ${id} has an unreadable sizes value at ${viewport}px`);
        if (Number.isFinite(declaredWidth)) {
          expect(
            Math.abs(declaredWidth - renderedWidth) <= 0.1,
            `${route}: pet ${id} sizes is ${declaredWidth.toFixed(2)}px at ${viewport}px but CSS renders ${renderedWidth.toFixed(2)}px`
          );
        }
      }
    }

    if (src) {
      const base = src.replace(/-card\.webp$/, "");
      const expectedSrcset = `${base}-card-320.webp 320w, ${base}-card-480.webp 480w, ${base}-card-640.webp 640w`;
      expect(srcset === expectedSrcset, `${route}: pet ${id} has incorrect responsive srcset`);
      const fallback = join(dist, src.replace(/^\//, ""));
      expect(existsSync(fallback), `${route}: pet ${id} fallback image is missing from dist`);
      if (existsSync(fallback)) expect(statSync(fallback).size < 500_000, `${route}: pet ${id} fallback image exceeds 500 KB`);

      for (const width of [320, 480, 640]) {
        const variant = join(dist, `${base.replace(/^\//, "")}-card-${width}.webp`);
        expect(existsSync(variant), `${route}: pet ${id} is missing its ${width}px variant`);
        if (existsSync(variant)) {
          const dimensions = webpDimensions(variant);
          expect(dimensions?.[0] === width && dimensions?.[1] === width, `${route}: pet ${id} ${width}px variant has incorrect dimensions`);
        }
      }
    }
  }
}

for (const route of ["/", "/zh-CN/"]) {
  const file = route === "/" ? join(dist, "index.html") : join(dist, "zh-CN/index.html");
  const html = readFileSync(file, "utf8");
  const expectedCta = route === "/" ? "/install/" : "/zh-CN/install/";
  const heroCta = html.match(/<a\b[^>]*\bdata-home-install-cta\b[^>]*>/)?.[0];
  expect(Boolean(heroCta), `${route}: missing homepage hero Install CTA`);
  expect(heroCta?.includes(`href="${expectedCta}"`), `${route}: homepage hero Install CTA is not localized`);
  const expectedIntentCopy = route === "/"
    ? "unofficial JoJo desktop pets for OpenAI Codex on macOS and Windows"
    : "非官方 JoJo 角色与替身可供挑选，支持 macOS 和 Windows";
  expect(html.includes(expectedIntentCopy), `${route}: missing natural Codex Desktop search-intent context`);
  const jsonLd = extract(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  expect(Boolean(jsonLd), `${route}: missing WebSite JSON-LD`);
  if (jsonLd) {
    try {
      const data = JSON.parse(jsonLd)["@graph"]?.find((node) => node["@type"] === "WebSite");
      expect(hasSiteAuthor(data), `${route}: missing WebSite author`);
      expect(data?.url === "https://pixelstand.geoqiao.me/", `${route}: JSON-LD has incorrect site URL`);
      expect(data?.name === "JoJo Codex Pet", `${route}: JSON-LD has incorrect site name`);
    } catch (error) {
      failures.push(`${route}: invalid JSON-LD (${error.message})`);
    }
  }
}

for (const route of ["/install/", "/zh-CN/install/"]) {
  const file = join(dist, route.replace(/^\//, ""), "index.html");
  const html = readFileSync(file, "utf8");
  const optionIds = [...html.matchAll(/<option value="(part-[^"]+)"/g)].map((match) => match[1]);
  expect(optionIds.length === 36, `${route}: expected 36 Released pet options, found ${optionIds.length}`);
  expect(
    optionIds.length === releasedIds.length && optionIds.every((id, index) => id === releasedIds[index]),
    `${route}: selector IDs do not match the staged Released-pet allowlist`
  );
  for (const method of ["codex", "bash", "powershell", "npx"]) {
    expect(html.includes(`data-action-method="${method}"`), `${route}: missing ${method} install action`);
  }
  const methodsIndex = html.indexOf('id="install-methods"');
  const releasedListIndex = html.indexOf('class="released-section"');
  expect(methodsIndex >= 0, `${route}: missing install-methods marker`);
  expect(releasedListIndex >= 0, `${route}: missing Released pet list marker`);
  if (methodsIndex >= 0 && releasedListIndex >= 0) {
    expect(methodsIndex < releasedListIndex, `${route}: install methods must precede the Released pet list`);
  }
  expect(html.includes('id="install-faq-title"'), `${route}: missing visible install FAQ`);
  const isChinese = route.startsWith("/zh-CN/");
  const expectedProductCopy = isChinese
    ? "免费、非官方的像素桌宠，在 macOS 或 Windows 的 Codex 桌面应用"
    : "free, unofficial pixel pet for the OpenAI Codex desktop app on macOS or Windows";
  const expectedCodexSupport = isChinese
    ? "需要支持 Pets 的 Codex 桌面应用"
    : "Requires the Codex desktop app with Pets support";
  expect(html.includes(expectedProductCopy), `${route}: missing desktop-pet product explanation`);
  expect(html.includes(expectedCodexSupport), `${route}: missing Codex desktop Pets prerequisite`);
  expect(html.includes("If the codex:// link does not open") || html.includes("codex:// 深链没有打开"), `${route}: missing deep-link fallback guidance`);
  expect(html.includes("Settings &gt; Pets") && html.includes("Refresh"), `${route}: missing early post-install refresh guidance`);
  expect(html.includes('<details class="other-methods"'), `${route}: alternative methods are not inside native details`);
  const expectedMethodSummary = isChinese ? "其他安装方式" : "Other install methods";
  expect(html.includes("<summary") && html.includes(expectedMethodSummary), `${route}: missing localized alternative-method summary`);
  expect(html.includes("data-copy-page-link"), `${route}: missing responsive page-link copy action`);
}

for (const route of ["/parts/", "/zh-CN/parts/"]) {
  const file = join(dist, route.replace(/^\//, ""), "index.html");
  const html = readFileSync(file, "utf8");
  const prefix = route.startsWith("/zh-CN/") ? "/zh-CN" : "";
  for (const id of JSON.parse(readFileSync(join(dist, "api/catalog-ids.json"), "utf8"))) {
    expect(html.includes(`href="${prefix}/pets/${id}/"`), `${route}: missing direct pet link for ${id}`);
  }
}

for (const file of htmlFiles.filter((path) => path.includes(`${sep}pets${sep}`))) {
  const route = routeFor(file);
  const html = readFileSync(file, "utf8");
  const isReleased = html.includes('data-status="released"');
  const petId = route.match(/\/pets\/([^/]+)\//)?.[1];
  expect(html.includes('href="#install-this-pet"') === isReleased, `${route}: Released-only install anchor is inconsistent`);
  const deepLinkCount = [...html.matchAll(/<a[^>]+data-install-deeplink/g)].length;
  expect(deepLinkCount === (isReleased ? 1 : 0), `${route}: expected one primary Codex action for Released pets`);
  if (isReleased) {
    const isChinese = route.startsWith("/zh-CN/");
    const expectedProductCopy = isChinese
      ? "给 Codex 桌面应用使用的免费、非官方动画宠物，不是独立手机应用"
      : "free, unofficial animated pet for the Codex desktop app—not a standalone mobile app";
    expect(html.includes(expectedProductCopy), `${route}: missing detail desktop-pet product explanation`);
    expect(html.includes(isChinese ? "需要支持 Pets 的 Codex 桌面应用" : "Requires the Codex desktop app with Pets support"), `${route}: missing detail Codex desktop Pets prerequisite`);
    expect(html.includes(isChinese ? "其他安装方式" : "Other install methods"), `${route}: missing detail alternative-method summary`);
    expect(html.includes("data-copy-page-link"), `${route}: missing detail page-link copy action`);
    expect(html.includes('class="package-link"') && !html.includes('class="button package-link"'), `${route}: Package files must remain an auxiliary link`);
  }

  const breadcrumb = html.match(/<nav class="breadcrumbs"[\s\S]*?<\/nav>/)?.[0];
  expect(Boolean(breadcrumb), `${route}: missing visible breadcrumb navigation`);
  if (breadcrumb) {
    const prefix = route.startsWith("/zh-CN/") ? "/zh-CN" : "";
    expect(breadcrumb.includes(`href="${prefix}/"`), `${route}: breadcrumb is missing Gallery target`);
    expect(breadcrumb.includes(`href="${prefix}/parts/"`), `${route}: breadcrumb is missing Parts target`);
    expect(breadcrumb.includes('aria-current="page"'), `${route}: breadcrumb is missing current page marker`);
  }

  const jsonLd = extract(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (jsonLd) {
    try {
      const data = JSON.parse(jsonLd);
      expect(hasSiteAuthor(data.isPartOf), `${route}: missing parent WebSite author`);
      const items = data.breadcrumb?.itemListElement;
      expect(Array.isArray(items) && items.length === 3, `${route}: BreadcrumbList must contain three visible levels`);
      if (Array.isArray(items) && items.length === 3) {
        const expectedUrls = [
          "https://pixelstand.geoqiao.me" + (route.startsWith("/zh-CN/") ? "/zh-CN/" : "/"),
          "https://pixelstand.geoqiao.me" + (route.startsWith("/zh-CN/") ? "/zh-CN/parts/" : "/parts/"),
          "https://pixelstand.geoqiao.me" + route
        ];
        expect(items.every((item, index) => item.position === index + 1 && item.item === expectedUrls[index]), `${route}: BreadcrumbList does not match visible targets`);
      }
    } catch (error) {
      failures.push(`${route}: invalid detail JSON-LD (${error.message})`);
    }
  } else {
    failures.push(`${route}: missing detail JSON-LD for BreadcrumbList`);
  }

  const profile = html.match(/<section[^>]*data-editorial-profile="([^"]+)"[\s\S]*?<\/section>/)?.[0];
  const expectedProfile = Boolean(petId && editorialProfileIds.has(petId));
  expect(Boolean(profile) === expectedProfile, `${route}: editorial profile coverage is inconsistent`);
  if (profile && petId) {
    expect(profile.includes(`data-editorial-profile="${petId}"`), `${route}: editorial profile ID does not match route`);
    for (const section of ["about", "animationQa", "packageCompatibility"]) {
      const body = profile.match(new RegExp(`<article[^>]*data-profile-section="${section}"[\\s\\S]*?<p[^>]*>([\\s\\S]*?)<\\/p>`))?.[1];
      expect(Boolean(body), `${route}: missing editorial ${section} content`);
      if (body) {
        const normalized = body.replace(/\s+/g, " ").trim();
        const key = `${section}:${normalized}`;
        expect(!profileBodies.has(key), `${route}: duplicate editorial ${section} content with ${profileBodies.get(key)}`);
        profileBodies.set(key, route);
      }
    }
  }

  const tuskMatch = petId?.match(/^part-07-tusk-act-([1-4])$/);
  if (tuskMatch) {
    const act = tuskMatch[1];
    const isChinese = route.startsWith("/zh-CN/");
    const displayName = isChinese ? `牙 ACT${act}` : `Tusk ACT${act}`;
    const expectedTitle = isChinese
      ? `${displayName} — JoJo 第 7 部《飙马野郎》Codex 宠物`
      : `${displayName} — Part 7: Steel Ball Run Codex Pet`;
    const h1 = extract(html, /<h1[^>]*>([^<]+)<\/h1>/);
    const description = extract(html, /<meta name="description" content="([^"]+)"/);
    expect(h1 === displayName, `${route}: canonical Tusk H1 display name changed`);
    expect(html.includes(`<title>${expectedTitle}</title>`), `${route}: approved Tusk title changed`);
    expect(
      isChinese ? description?.includes("非官方像素动画宠物") : description?.includes("unofficial animated pixel Codex pet"),
      `${route}: metadata does not qualify the actual animated Codex pet product`
    );

    const lineage = html.match(/<nav class="lineage-nav" data-stand-lineage="part-07-johnny-joestar"[\s\S]*?<\/nav>/)?.[0];
    expect(Boolean(lineage), `${route}: missing Tusk lineage navigation`);
    if (lineage) {
      const prefix = isChinese ? "/zh-CN" : "";
      for (let stage = 1; stage <= 4; stage += 1) {
        const stageName = isChinese ? `牙 ACT${stage}` : `Tusk ACT${stage}`;
        const anchor = isChinese
          ? `${stageName} — 像素动画 Codex 宠物`
          : `${stageName} — animated Codex pet`;
        expect(
          lineage.includes(`href="${prefix}/pets/part-07-tusk-act-${stage}/"`) && lineage.includes(anchor),
          `${route}: missing descriptive crawlable ACT${stage} lineage anchor`
        );
      }
      expect((lineage.match(/→/g) ?? []).length === 3, `${route}: Tusk lineage order is not visibly connected`);
      expect(lineage.includes(`href="${prefix}/pets/${petId}/" aria-current="page"`), `${route}: current Tusk ACT is not identified in the lineage`);
    }

    const relationship = html.match(/<dd[^>]*data-relationship-links[\s\S]*?<\/dd>/)?.[0];
    const ownerName = isChinese ? "乔尼·乔斯达" : "Johnny Joestar";
    const ownerHref = `${isChinese ? "/zh-CN" : ""}/pets/part-07-johnny-joestar/`;
    expect(
      Boolean(relationship?.includes(`href="${ownerHref}"`) && relationship.includes(ownerName)),
      `${route}: Johnny Joestar relationship link was not preserved`
    );
  }
}

if (existsSync(notFoundFile)) {
  const html = readFileSync(notFoundFile, "utf8");
  expect(html.includes('<meta name="robots" content="noindex, follow">'), "404.html: missing noindex");
  expect(!html.includes('rel="canonical"'), "404.html: must not declare a canonical URL");
  expect(html.includes("这里没有宠物") && html.includes("NO PET HERE"), "404.html: missing English or zh-CN copy");
  for (const href of ["/", "/roster/", "/install/", "/zh-CN/", "/zh-CN/roster/", "/zh-CN/install/"]) {
    expect(html.includes(`href="${href}"`), `404.html: missing link to ${href}`);
  }
}

if (failures.length > 0) {
  console.error(`Web output validation failed with ${failures.length} issue(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Validated ${htmlFiles.length} HTML files: released pets are visible and SEO metadata is consistent.`);
