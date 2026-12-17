// Single source for what the public site says. Facts come from the company profile,
// the registration certificate and each product's own documentation.

export const COMPANY = {
  name: "Solertia Novarum Ltd",
  shortName: "Solertia Novarum",
  founder: "Silas HAKUZWIMANA",
  email: "info.solertianovarum@gmail.com",
  phone: "+250 783 749 019",
  phoneHref: "tel:+250783749019",
  address: "Bigaga, Bushenyi, Mareba, Bugesera, Eastern Province, Rwanda",
  registration: "157162866",
  mapUrl: "https://www.google.com/maps/search/?api=1&query=Mareba%2C+Bugesera%2C+Rwanda",
};

export const whatsapp = (text = "Hello Solertia Novarum, I would like to ask about ") =>
  `https://wa.me/250783749019?text=${encodeURIComponent(text)}`;

export interface ServiceArea {
  slug: string;
  title: string;
  summary: string;
  intro: string;
  offers: { title: string; text: string }[];
  fit: string[];
  /** Pre-selected in the project form. */
  serviceIds: string[];
}

export const SERVICE_AREAS: ServiceArea[] = [
  {
    slug: "software-development",
    title: "Software development",
    summary:
      "Websites, web and mobile applications, and management systems built around how your organization already works.",
    intro:
      "We design and build the whole product: the screens people use, the server logic behind them, and the database that keeps the records.",
    offers: [
      {
        title: "Business and organization websites",
        text: "With a matching mobile app, or either one on its own.",
      },
      {
        title: "Management systems and dashboards",
        text: "For schools, businesses and institutions that have outgrown paper and spreadsheets.",
      },
      {
        title: "Custom web applications",
        text: "Built around your own processes, not a template you have to bend to.",
      },
      {
        title: "Mobile apps for Android and iOS",
        text: "One shared codebase, so you do not pay to build the same app twice.",
      },
      {
        title: "Changes to software you already have",
        text: "We extend and customize existing systems when replacing them makes no sense.",
      },
      {
        title: "Maintenance and support",
        text: "A monthly plan for updates, fixes, hosting care and technical help after launch.",
      },
    ],
    fit: [
      "Staff type the same information into several places",
      "Reports take days because the data is on paper",
      "Customers cannot find you, book or order online",
    ],
    serviceIds: ["custom-software"],
  },
  {
    slug: "it-consultancy",
    title: "IT consultancy and systems",
    summary:
      "Independent advice on what you have, what is missing and what to do next, then help putting it in place.",
    intro:
      "Many organizations do not need new software first. They need to understand what they already have. We start there, and we will tell you when the answer is not to build anything.",
    offers: [
      {
        title: "Systems analysis and advice",
        text: "A clear picture of your current tools, the gaps, and the options with their costs.",
      },
      {
        title: "Computer systems planning",
        text: "Hardware, software and networks designed to work together.",
      },
      {
        title: "Database design and migration",
        text: "Moving your records to a better system without losing them.",
      },
      {
        title: "Installation and deployment",
        text: "Software set up, configured and running on your computers or servers.",
      },
      {
        title: "IT maintenance and support",
        text: "Hardware repair, troubleshooting, updates and monitoring.",
      },
      {
        title: "Staff guidance",
        text: "We train the people who will use the new system before we leave.",
      },
    ],
    fit: [
      "You are about to buy a system and want a second opinion",
      "Your old system is slow, unsupported or hard to change",
      "Nobody on your team is responsible for IT",
    ],
    serviceIds: ["it-consultancy"],
  },
  {
    slug: "iot-ai-data",
    title: "IoT, AI and data",
    summary:
      "Smart attendance, monitoring, reporting and automation that connect devices, data and software.",
    intro:
      "We build practical tools that collect information automatically and turn it into something you can act on.",
    offers: [
      {
        title: "Smart attendance",
        text: "Know who is present without passing a register around.",
      },
      {
        title: "Sensor monitoring",
        text: "Readings from equipment or places, visible on one screen.",
      },
      {
        title: "IoT prototypes",
        text: "A working proof of concept before you commit to a full rollout.",
      },
      {
        title: "Data entry, processing and analysis",
        text: "Raw records cleaned, organized and turned into reports.",
      },
      {
        title: "AI tools for repetitive work",
        text: "Simple, focused automation for tasks that are heavy on data or repetition.",
      },
    ],
    fit: [
      "Attendance or readings are still collected by hand",
      "You have years of data and no clear reports",
      "Your team repeats the same task every day",
    ],
    serviceIds: ["iot", "ai-ml", "data-analytics"],
  },
  {
    slug: "institutional-training",
    title: "Training for institutions",
    summary:
      "A complete course for your students or staff, with a clear scope, schedule and price.",
    intro:
      "Schools, TVET institutions and companies can book a whole course for a group. Every participant gets structured, hands-on practice.",
    offers: [
      {
        title: "Coding courses for classes",
        text: "Practical programming for students, matched to their level.",
      },
      {
        title: "Software skills for teams",
        text: "Training on the tools your staff use or are about to use.",
      },
      {
        title: "TVET group training",
        text: "Customized computer training alongside your own program.",
      },
      {
        title: "Internships for your learners",
        text: "Structured placements where students follow professional workflows under guidance.",
      },
    ],
    fit: [
      "Your students need practice beyond the theory",
      "Your staff are moving to a new system",
      "You want one provider for the trainer, plan and assessment",
    ],
    serviceIds: ["institutional-training"],
  },
];

export const TECHNOLOGIES: { group: string; items: string[] }[] = [
  {
    group: "Frontend",
    items: ["HTML5", "CSS3", "JavaScript", "TypeScript", "React", "Next.js", "Vue.js", "Angular"],
  },
  {
    group: "Backend",
    items: [
      "Node.js",
      "Express.js",
      "NestJS",
      "Java",
      "Spring Boot",
      "Python",
      "Django",
      "PHP",
      "Laravel",
      "Go",
    ],
  },
  { group: "Databases", items: ["MySQL", "MongoDB", "PostgreSQL", "Firebase", "Supabase"] },
  { group: "Mobile apps", items: ["Flutter", "React Native"] },
  { group: "Embedded systems", items: ["C", "C++", "Python"] },
  { group: "AI and machine learning", items: ["Python"] },
  { group: "UI/UX design", items: ["Figma", "Adobe Photoshop"] },
  { group: "Media and animation", items: ["Adobe Animate (Flash)", "Blender"] },
  { group: "Delivery", items: ["Docker", "Kubernetes", "GitHub Actions"] },
];

export const SERVICE_OPTIONS: { id: string; label: string }[] = [
  { id: "custom-software", label: "Website, web or mobile app" },
  { id: "maintenance-support", label: "Maintenance and support" },
  { id: "it-consultancy", label: "IT advice and systems design" },
  { id: "installation-deployment", label: "Software installation" },
  { id: "data-analytics", label: "Data processing and reports" },
  { id: "ai-ml", label: "AI and automation" },
  { id: "iot", label: "IoT and smart attendance" },
  { id: "institutional-training", label: "Training for a group" },
];

export const WORK_MODELS = [
  {
    title: "Fixed-price package",
    text: "For common needs such as a business website or a school attendance setup. You know the scope, price and delivery time before we start.",
  },
  {
    title: "Monthly support plan",
    text: "Updates, bug fixes, hosting care and technical support from the team that already knows your system.",
  },
  {
    title: "Group training",
    text: "One complete course for your class or staff, with an agreed schedule and price.",
  },
  {
    title: "Student project studio",
    text: "Affordable development by advanced learners, supervised and quality-checked by our team under a written agreement.",
  },
];

export const PROCESS = [
  { title: "Discover", text: "We listen, ask questions and write down what you need." },
  { title: "Plan", text: "We agree on scope, timeline, price and what the result will look like." },
  { title: "Build", text: "We develop in stages and show you working software along the way." },
  { title: "Test", text: "We check that everything works before delivery." },
  { title: "Deliver", text: "We put it into use and train the people who will use it." },
  { title: "Support", text: "We stay available for fixes, updates and improvements." },
];

/** What "competent" means to us, shown on the careers page. */
export const TALENT = [
  { title: "Strong basics", text: "You understand how things work underneath, not only which tool to use." },
  { title: "Proof of work", text: "You can show something you built, fixed, taught or organized, and say which part was yours." },
  { title: "Clear communication", text: "You explain ideas simply, ask when you are unsure and write things down." },
  { title: "Care for quality", text: "You test your work, finish what you start and think about the people who will use it." },
  { title: "Eagerness to learn", text: "You pick up new tools, welcome feedback and share what you know." },
  { title: "Reliability", text: "You keep your word, protect people's data and say early when something will be late." },
];

export const SKILLS_WANTED = [
  { title: "Software development", text: "React, TypeScript, Node.js, Java, Spring Boot and PostgreSQL." },
  { title: "Mobile, IoT and AI", text: "Flutter, React Native, C, C++ and Python." },
  { title: "Design", text: "Figma, and screens that everyone can use, including people with disabilities." },
  { title: "Training", text: "Patient teaching, clear lessons and honest feedback." },
  { title: "Sales and partnerships", text: "Listening to schools and businesses, and turning a need into a clear proposal." },
];

export const VALUES = [
  { title: "Craftsmanship", text: "We build things properly, test them, and stand behind them." },
  { title: "Practicality", text: "Solutions that work in real conditions, not just in demonstrations." },
  { title: "Integrity", text: "Clear prices, clear agreements, and honest advice, even when it means saying no." },
  { title: "Learning", text: "We keep learning, and we share what we know." },
  { title: "Local impact", text: "Skills, jobs and opportunities close to where we live and work." },
];

export interface Product {
  slug: "umuhanda-prep" | "educatum";
  /** Until changed in the dashboard. An id from CATEGORIES in catalog.ts. */
  category: "education";
  name: string;
  tagline: string;
  summary: string;
  audience: string;
  image: { src: string; width: number; height: number; alt: string };
  facts: { value: string; label: string }[];
  features: { title: string; text: string }[];
  forWhom: { title: string; text: string }[];
  note: string;
  form: { title: string; intro: string; button: string; roles: string[]; orgLabel: string };
}

export const PRODUCTS: Product[] = [
  {
    slug: "umuhanda-prep",
    category: "education",
    name: "Umuhanda Prep",
    tagline: "Practise the provisional driving licence theory test, even offline.",
    summary:
      "An exam simulator for learner drivers in Rwanda. It follows the real test format and keeps working when the phone has no internet.",
    audience: "For learner drivers and driving schools",
    image: {
      src: "/img/umuhanda-prep-desktop.webp",
      width: 1280,
      height: 600,
      alt: "Umuhanda Prep home page showing a practice question about a pedestrian crossing sign",
    },
    facts: [
      { value: "20", label: "questions per exam" },
      { value: "20 min", label: "on the clock" },
      { value: "12 / 20", label: "to pass" },
      { value: "4", label: "languages" },
    ],
    features: [
      {
        title: "The real format",
        text: "Twenty questions in twenty minutes with a pass mark of 12, submitted automatically when time runs out.",
      },
      {
        title: "Works without internet",
        text: "Once the exams are saved on the phone, a mock exam runs in airplane mode. Results sync later.",
      },
      {
        title: "Kinyarwanda first",
        text: "Also in English, French and Kiswahili, so people can learn the rules in the language they think in.",
      },
      {
        title: "Learn from every mistake",
        text: "Study mode and a full review after each exam show which topics need more work.",
      },
    ],
    forWhom: [
      {
        title: "Learner drivers",
        text: "Practise on any phone with a browser, and go to the test knowing what to expect.",
      },
      {
        title: "Driving schools",
        text: "See which students are ready, when they choose to share results, and buy vouchers for a group.",
      },
    ],
    note: "Umuhanda Prep is an independent learning tool. It is not affiliated with Rwanda National Police.",
    form: {
      title: "Hear when Umuhanda Prep opens",
      intro: "Leave your details and we will contact you when you can start practising.",
      button: "Tell me when it opens",
      roles: ["Learner driver", "Driving school", "Other"],
      orgLabel: "Driving school, if any",
    },
  },
  {
    slug: "educatum",
    category: "education",
    name: "Educatum",
    tagline: "Skillful assessment for a new generation.",
    summary:
      "Helps schools prepare, review, run and mark tests without the paper cycle, even when the internet is weak.",
    audience: "For primary, secondary, TVET and teacher training schools",
    image: {
      src: "/img/educatum-desktop.webp",
      width: 1280,
      height: 800,
      alt: "Educatum home page explaining how schools can run tests and exams without paper",
    },
    facts: [
      { value: "1", label: "workflow from draft to results" },
      { value: "Offline", label: "exams that sync later" },
      { value: "3", label: "languages" },
    ],
    features: [
      {
        title: "Exams that survive a lost connection",
        text: "Once a student starts, the exam runs without internet. Answers are encrypted on the device and sync when the connection returns.",
      },
      {
        title: "Fair by design",
        text: "Questions and options are shuffled for each student, and each access code works once, only after the teacher starts the exam.",
      },
      {
        title: "Quality before the exam",
        text: "Every test can pass a review step, using standards your school controls.",
      },
      {
        title: "Less marking by hand",
        text: "Objective questions are marked automatically. Written answers are marked against rubrics on one screen.",
      },
    ],
    forWhom: [
      {
        title: "School leaders",
        text: "Fewer print runs, fewer leaked papers and one reliable record of results.",
      },
      {
        title: "Teachers",
        text: "Build a test once, reuse questions every term and get marking time back.",
      },
      {
        title: "Students",
        text: "A fair exam on a lab computer or phone, in Kinyarwanda, English or French.",
      },
    ],
    note: "Educatum assessments are school assessments, not national examinations.",
    form: {
      title: "Request a pilot for your school",
      intro: "Tell us about your school. We will contact you to plan a pilot.",
      button: "Request a pilot",
      roles: ["Head teacher or director", "Teacher", "IT or administration", "Other"],
      orgLabel: "School name and district",
    },
  },
];

export const JAVA_MODULES = [
  { title: "HTML and CSS", text: "Structure and style real pages." },
  { title: "JavaScript", text: "Make pages respond to people." },
  { title: "React and TypeScript", text: "Build interfaces that stay maintainable." },
  { title: "SQL and PostgreSQL", text: "Design tables and ask them good questions." },
  { title: "Core Java and OOP", text: "Think in objects and write clean code." },
  { title: "Spring Boot", text: "Build the backend and its API." },
  { title: "Full-stack integration and Flyway", text: "Connect every layer and version the database." },
  { title: "Testing, Docker and deployment", text: "Prove it works, then ship it." },
];

export const COURSES: { group: string; items: { id: string; name: string }[] }[] = [
  {
    group: "Programming languages",
    items: [
      { id: "course-java", name: "Java" },
      { id: "course-javascript", name: "JavaScript" },
      { id: "course-typescript", name: "TypeScript" },
      { id: "course-python", name: "Python" },
      { id: "course-c", name: "C" },
      { id: "course-cpp", name: "C++" },
      { id: "course-php", name: "PHP" },
      { id: "course-go", name: "Go" },
      { id: "course-rust", name: "Rust" },
      { id: "course-dart", name: "Dart" },
    ],
  },
  {
    group: "Web and backend",
    items: [
      { id: "course-html-css", name: "HTML5 and CSS3" },
      { id: "course-react", name: "React" },
      { id: "course-spring-boot", name: "Spring Boot" },
      { id: "course-node", name: "Node.js" },
      { id: "course-express", name: "Express.js" },
      { id: "course-nestjs", name: "NestJS" },
      { id: "course-nextjs", name: "Next.js" },
      { id: "course-vue", name: "Vue.js" },
      { id: "course-angular", name: "Angular" },
      { id: "course-laravel", name: "Laravel" },
      { id: "course-django", name: "Django" },
      { id: "course-flask", name: "Flask" },
      { id: "course-fastapi", name: "FastAPI" },
    ],
  },
  {
    group: "Databases",
    items: [
      { id: "course-postgresql", name: "PostgreSQL" },
      { id: "course-mysql", name: "MySQL" },
      { id: "course-mongodb", name: "MongoDB" },
    ],
  },
  {
    group: "Mobile apps",
    items: [
      { id: "course-flutter", name: "Flutter" },
      { id: "course-react-native", name: "React Native" },
    ],
  },
  {
    group: "Embedded systems and AI",
    items: [
      { id: "course-embedded-c", name: "Embedded C and C++" },
      { id: "course-embedded-python", name: "Embedded Python" },
      { id: "course-ai-ml", name: "AI and machine learning with Python" },
    ],
  },
  {
    group: "Design and media",
    items: [
      { id: "course-figma", name: "UI/UX design with Figma" },
      { id: "course-photoshop", name: "Adobe Photoshop" },
      { id: "course-animate", name: "Adobe Animate (Flash)" },
      { id: "course-blender", name: "Blender" },
    ],
  },
];

export const MAIN_PROGRAMS = [
  { id: "fullstack-java", name: "Full-Stack Java Engineering (24 weeks)" },
];

export interface Internship {
  id: string;
  name: string;
  /** With the length, for the application form and the dashboard. */
  option: string;
  summary: string;
  practice: string[];
  facts: string[];
}

export const INTERNSHIPS: Internship[] = [
  {
    id: "internship-software",
    name: "Software development",
    option: "Software development internship (2 months)",
    summary: "Work through a complete application, from the interface to the server and the database.",
    practice: [
      "Interfaces with React and TypeScript",
      "Servers and APIs with Node.js, Spring Boot or Django",
      "Databases with PostgreSQL or MySQL",
      "Git, Docker and deployment",
    ],
    facts: ["Remote", "2 months"],
  },
  {
    id: "internship-networking",
    name: "Networking and internet technology",
    option: "Networking and internet technology internship (2 months)",
    summary: "Design, configure and repair networks in a simulator before you touch real equipment.",
    practice: [
      "Routers and switches in Cisco Packet Tracer",
      "IP addressing, routing and VLANs",
      "Firewalls and secure remote access",
      "Finding faults with Wireshark",
    ],
    facts: ["Remote", "2 months"],
  },
  {
    id: "internship-frontend",
    name: "Frontend web development",
    option: "Frontend web internship (8 weeks)",
    summary: "Turn designs into fast pages that work on every phone, and learn how a team reviews code.",
    practice: [
      "HTML5, CSS3 and JavaScript",
      "React and reusable components",
      "Responsive and accessible design",
      "Code reviews and version control",
    ],
    facts: ["8 weeks"],
  },
];

export const INTERNSHIP_FAQS = [
  {
    q: "Who can apply?",
    a: "Secondary, TVET and university students, recent graduates, and anyone changing career. You should already know the basics of the subject.",
  },
  {
    q: "What do I need?",
    a: "A computer, an internet connection you can rely on, and time every week to practise.",
  },
  {
    q: "Can my school send a group?",
    a: "Yes. Schools and TVET institutions can arrange placements for several learners at once, with one agreed plan.",
  },
];

const LABELS: Record<string, string> = Object.fromEntries([
  ...MAIN_PROGRAMS.map((p) => [p.id, p.name]),
  ...INTERNSHIPS.map((i) => [i.id, i.option]),
  ...COURSES.flatMap((g) => g.items.map((c) => [c.id, `${c.name} course`])),
  ...SERVICE_OPTIONS.map((s) => [s.id, s.label]),
  ...PRODUCTS.map((p) => [p.slug, p.name]),
]);
/** Readable name for a stored id. Older records keep their original value. */
export const labelFor = (id?: string | null) => (id ? (LABELS[id] ?? id.toUpperCase()) : "");

export const FAQS = [
  {
    q: "How much will my project cost?",
    a: "It depends on the scope. The Pricing page shows where each service starts. We agree on a written scope, timeline and price before any work starts.",
  },
  {
    q: "Do I need to know exactly what I want?",
    a: "No. The first step is to listen and write down what you need. Sometimes the right answer is a smaller tool, or none, and we will say so.",
  },
  {
    q: "What happens after the software is delivered?",
    a: "We train the people who will use it. You can then choose a monthly plan for updates, fixes, hosting care and support.",
  },
  {
    q: "Do you work with clients outside Rwanda?",
    a: "Yes. We are based in Bugesera District, serve clients and learners across Rwanda, and are open to remote work with clients in other countries.",
  },
  {
    q: "Can a complete beginner join the academy?",
    a: "Yes. The Full-Stack Java program starts from HTML and CSS. A placement assessment helps us suggest the right starting point.",
  },
  {
    q: "Do learners receive a certificate?",
    a: "Learners in the Full-Stack Java program receive a company certificate when they meet the attendance and assessment requirements.",
  },
  {
    q: "Do you issue EBM invoices?",
    a: "Yes. Every engagement has a written agreement and every invoice is issued through the EBM system, as Rwandan law requires.",
  },
];
