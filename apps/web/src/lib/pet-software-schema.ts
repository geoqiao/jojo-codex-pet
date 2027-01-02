import type { Locale } from "@jojo-codex-pet/catalog";
import { route, ui } from "./i18n";
import { website } from "./website";

export function petSoftwareSchema(locale: Locale, path: "/" | "/install/", description: string) {
  const homeUrl = new URL(route(locale, "/"), website.url).href;
  const pageUrl = new URL(route(locale, path), website.url).href;
  const labels = ui[locale].nav;
  const breadcrumbs = path === "/"
    ? [
        { name: locale === "en" ? "Geo Qiao’s projects" : "Geo Qiao 的项目", item: new URL("/projects/", website.author.url).href },
        { name: labels.gallery, item: homeUrl }
      ]
    : [
        { name: labels.gallery, item: homeUrl },
        { name: labels.install, item: pageUrl }
      ];

  return {
    "@context": "https://schema.org",
    "@graph": [
      ...(path === "/" ? [{ ...website, description }] : []),
      {
        "@type": "SoftwareApplication",
        "@id": new URL("#software", website.url).href,
        name: website.name,
        url: homeUrl,
        description,
        inLanguage: locale,
        operatingSystem: "macOS, Windows",
        applicationCategory: "DeveloperApplication",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
          url: new URL(route(locale, "/install/"), website.url).href
        },
        author: website.author
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbs.map((crumb, index) => ({
          "@type": "ListItem",
          position: index + 1,
          ...crumb
        }))
      }
    ]
  };
}
