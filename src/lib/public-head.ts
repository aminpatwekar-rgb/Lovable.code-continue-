import { canonicalLink } from "@/lib/seo";

export function publicHead(path: string, title: string, description: string) {
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `https://workonyx.org${path}` },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [canonicalLink(path)],
  };
}
