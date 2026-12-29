// Central SEO helpers for the public pages.
export const SITE_URL = "https://workonyx.org";
export const SITE_NAME = "ONYX";
export const SITE_TAGLINE = "One platform for every classroom";
export const OG_IMAGE = `${SITE_URL}/icon-512.png`;

export function canonicalLink(path: string) {
  return { rel: "canonical", href: `${SITE_URL}${path === "/" ? "" : path}` };
}

/** Builds a JSON-LD <script> entry for a route's `head().scripts`. */
export function jsonLd(data: Record<string, unknown>) {
  return { type: "application/ld+json", children: JSON.stringify(data) };
}

export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;
export const YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@WorkONYX";
export const PROMO_VIDEO_ID = "frZuSxAdkQ8";
export const PROMO_VIDEO_URL = `https://www.youtube.com/watch?v=${PROMO_VIDEO_ID}`;
export const PROMO_VIDEO_EMBED_URL = `https://www.youtube.com/embed/${PROMO_VIDEO_ID}`;

export const ORGANIZATION_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/icon-512.png`,
  email: "workonyx.support@gmail.com",
  slogan: SITE_TAGLINE,
  sameAs: [YOUTUBE_CHANNEL_URL],
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "workonyx.support@gmail.com",
      url: `${SITE_URL}/contact`,
    },
  ],
};

export const PROMO_VIDEO_LD = {
  "@context": "https://schema.org",
  "@type": "VideoObject",
  name: "AI Detectors Fail. Block Copy-Paste Instead. | ONYX",
  description:
    "ONYX helps schools, colleges, and coaching centres block copy-paste, see how typed answers were actually written, and grade handwritten and typed work in one place.",
  thumbnailUrl: [`https://i.ytimg.com/vi/${PROMO_VIDEO_ID}/maxresdefault.jpg`],
  uploadDate: "2026-12-29T07:29:36-08:00",
  duration: "PT1M1S",
  contentUrl: PROMO_VIDEO_URL,
  embedUrl: PROMO_VIDEO_EMBED_URL,
  publisher: { "@id": ORGANIZATION_ID },
};

export const WEBSITE_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: SITE_NAME,
  url: SITE_URL,
  publisher: { "@id": ORGANIZATION_ID },
};

export function contactPageLd(description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    "@id": `${SITE_URL}/contact#webpage`,
    name: "Contact ONYX — Support & Institutional Enquiries",
    description,
    url: `${SITE_URL}/contact`,
    isPartOf: { "@id": WEBSITE_ID },
    mainEntity: { "@id": ORGANIZATION_ID },
  };
}

export const SOFTWARE_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: SITE_NAME,
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  url: SITE_URL,
  description:
    "Assignment platform for schools and colleges that shows teachers how work was made: paste-locked typed answers, writing replay, handwritten uploads, quizzes, grading and feedback.",
};

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${SITE_URL}${it.path === "/" ? "" : it.path}`,
    })),
  };
}

export function faqLd(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}
