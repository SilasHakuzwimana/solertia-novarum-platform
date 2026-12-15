import { COMPANY, FAQS, PRODUCTS, SERVICE_AREAS } from "./content";
import { t } from "./i18n";

interface PageMeta {
  /** English; translated by metaFor(). */
  title: string;
  description: string;
}

/** Every public page. The build prerenders these in each language and writes the sitemap from them. */
export const PAGES: Record<string, PageMeta> = {
  "/": {
    title: "Software, IT services and tech training in Rwanda",
    description:
      "We build websites, apps and management systems for schools and businesses in Rwanda, and train the next software engineers. Based in Bugesera.",
  },
  "/services": {
    title: "Services",
    description:
      "Software development, IT consultancy, IoT, AI and data services, and training for institutions across Rwanda.",
  },
  ...Object.fromEntries(
    SERVICE_AREAS.map((s) => [`/services/${s.slug}`, { title: s.title, description: s.summary }]),
  ),
  "/products": {
    title: "Products",
    description:
      "Umuhanda Prep for learner drivers and Educatum for schools: two products made in Rwanda that keep working offline.",
  },
  ...Object.fromEntries(
    PRODUCTS.map((p) => [`/products/${p.slug}`, { title: p.tagline, description: p.summary }]),
  ),
  "/academy": {
    title: "Training Academy: learn Java and web development",
    description:
      "A 24-week Full-Stack Java program, single-subject coding courses and internships. Learn by building real projects in Rwanda.",
  },
  "/academy/placement": {
    title: "Free Java level check",
    description:
      "Nine short questions that suggest whether to start Java at Foundation, Intermediate or Advanced level.",
  },
  "/academy/internships": {
    title: "Internships in software, networking and web development",
    description:
      "Structured internships with Solertia Novarum: practise software development, networking or frontend web development under guidance.",
  },
  "/academy/apply": {
    title: "Apply to the academy",
    description: "Apply for the Full-Stack Java program, a single-subject course or an internship.",
  },
  "/pricing": {
    title: "Pricing",
    description:
      "Starting prices for websites, management systems, mobile apps, support and training, shown in 12 currencies.",
  },
  "/careers": {
    title: "Careers",
    description: "Open positions at Solertia Novarum in Bugesera, Rwanda, and how to introduce yourself.",
  },
  "/about": {
    title: "About",
    description:
      "A Rwandan technology company founded by Silas HAKUZWIMANA. Our mission, values, team structure and registration details.",
  },
  "/start": {
    title: "Start a project",
    description: "Tell us the problem you want to solve. We will propose a clear plan and price.",
  },
  "/contact": {
    title: "Contact",
    description: "Call, WhatsApp or write to Solertia Novarum in Bugesera, Rwanda.",
  },
  "/privacy": {
    title: "Privacy notice",
    description: "What personal data this website collects, why, and how to have it corrected or deleted.",
  },
};
const NOT_FOUND: PageMeta = {
  title: "We could not find that page",
  description: "The link may be old, or the address mistyped.",
};

export const isPage = (path: string) => path in PAGES;

/** Title and description of a page in the current language. */
export function metaFor(path: string): PageMeta {
  const meta = PAGES[path] ?? NOT_FOUND;
  const product = PRODUCTS.find((p) => path === `/products/${p.slug}`);
  const title = t(meta.title).replace(/[.。]$/, "");
  return {
    title: path === "/" ? `${COMPANY.shortName} | ${title}` : `${title} | ${product?.name ?? COMPANY.shortName}`,
    description: t(meta.description),
  };
}

export function structuredData(path: string, site: string): object[] {
  const id = `${site}/#organization`;
  const data: object[] = [
    {
      "@context": "https://schema.org",
      "@type": "ProfessionalService",
      "@id": id,
      name: COMPANY.name,
      url: site,
      logo: `${site}/icon-512.png`,
      image: `${site}/og.png`,
      email: COMPANY.email,
      telephone: "+250783749019",
      taxID: COMPANY.registration,
      founder: { "@type": "Person", name: COMPANY.founder },
      areaServed: "Rwanda",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Bigaga, Bushenyi, Mareba",
        addressLocality: "Bugesera",
        addressRegion: "Eastern Province",
        addressCountry: "RW",
      },
    },
  ];
  if (path === "/")
    data.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQS.map((f) => ({
        "@type": "Question",
        name: t(f.q),
        acceptedAnswer: { "@type": "Answer", text: t(f.a) },
      })),
    });
  if (path === "/academy")
    data.push({
      "@context": "https://schema.org",
      "@type": "Course",
      name: t("Full-Stack Java Engineering"),
      description: t(PAGES["/academy"].description),
      provider: { "@id": id },
    });
  return data;
}
