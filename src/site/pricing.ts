/** Currencies visitors can choose. Prices are set in Rwandan francs and converted from there. */
export const CURRENCIES = [
  "RWF", "USD", "EUR", "GBP", "KES", "UGX", "TZS", "ZAR", "CAD", "CHF", "AED", "CNY",
] as const;
export type Currency = (typeof CURRENCIES)[number];
/** Units of each currency for one US dollar. */
export type Rates = Record<Currency, number>;

export const convert = (amount: number, from: Currency, to: Currency, rates: Rates) =>
  from === to ? amount : (amount / rates[from]) * rates[to];

export function money(amount: number, currency: Currency, lang: string) {
  const digits = amount >= 100 || ["RWF", "UGX", "TZS"].includes(currency) ? 0 : 2;
  return new Intl.NumberFormat(lang, {
    style: "currency",
    currency,
    currencyDisplay: "code",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

export interface Plan {
  id: string;
  name: string;
  text: string;
  unit: string;
  includes: string[];
  to: string;
  action: string;
}

/** What is offered. The amounts are set in the dashboard, under "Website". */
export const PLAN_GROUPS: { title: string; plans: Plan[] }[] = [
  {
    title: "Software and support",
    plans: [
      {
        id: "website",
        name: "Business website",
        text: "A professional website for a business, school or organization.",
        unit: "per project",
        includes: ["Works on phones and computers", "Contact form and WhatsApp", "Training for your staff"],
        to: "/start?services=custom-software",
        action: "Start a project",
      },
      {
        id: "system",
        name: "Management system",
        text: "Records, users and reports in one place, such as school attendance.",
        unit: "per project",
        includes: ["Built around the way you work", "Accounts for each role in your team", "Training for your staff"],
        to: "/start?services=custom-software",
        action: "Start a project",
      },
      {
        id: "mobile-app",
        name: "Mobile app",
        text: "An app for Android and iOS, with the server behind it.",
        unit: "per project",
        includes: ["Design agreed with you first", "Working versions to try along the way", "Help with publishing"],
        to: "/start?services=custom-software",
        action: "Start a project",
      },
      {
        id: "support",
        name: "Monthly support",
        text: "Care for the software and systems you depend on.",
        unit: "per month",
        includes: ["Fixes and updates", "Small improvements", "Advice when you need it"],
        to: "/start?services=maintenance-support",
        action: "Start a project",
      },
    ],
  },
  {
    title: "Academy",
    plans: [
      {
        id: "java-program",
        name: "Full-Stack Java Engineering",
        text: "The 24-week program, from HTML to a deployed application.",
        unit: "per learner",
        includes: ["Level check before you start", "Projects you build yourself", "Regular feedback"],
        to: "/academy/apply?program=fullstack-java",
        action: "Apply",
      },
      {
        id: "course",
        name: "Single course",
        text: "One language, framework, database or design tool.",
        unit: "per learner",
        includes: ["Choose only what you need", "Practice in every lesson", "Regular feedback"],
        to: "/academy#courses",
        action: "See the courses",
      },
      {
        id: "internship",
        name: "Internship",
        text: "Guided practice in software, networking or frontend web development.",
        unit: "per learner",
        includes: ["Weekly tasks", "Regular feedback", "A project to show employers"],
        to: "/academy/internships",
        action: "See internships",
      },
      {
        id: "group-training",
        name: "Training for institutions",
        text: "A complete course for a class or a team.",
        unit: "per group",
        includes: ["Content matched to your group", "Dates that suit your calendar", "Practical projects"],
        to: "/start?services=institutional-training",
        action: "Start a project",
      },
    ],
  },
];

export const PRICE_FAQS = [
  {
    q: "Is this the final price?",
    a: "It is where a typical order starts. You get the scope and a fixed price in writing before any work begins.",
  },
  {
    q: "Which currency will my invoice use?",
    a: "Rwandan francs or US dollars. The other currencies on this page are a guide to help you compare.",
  },
  {
    q: "How do I pay?",
    a: "We send payment instructions with your invoice. Pay only into an account in the name of Solertia Novarum Ltd.",
  },
  { q: "What about tax?", a: "Your invoice shows any tax that applies." },
];

export const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Internship"] as const;
export interface Job {
  title: string;
  type: (typeof JOB_TYPES)[number];
  place: string;
  description: string;
  /** Last day to apply, as YYYY-MM-DD. */
  closes: string;
}
