import type { Language } from "../../site/i18n";

/** Ready announcements, one line each, in every language of the site. */
export const TEMPLATES: { name: string; text: Record<Language, string> }[] = [
  {
    name: "Courses and internships",
    text: {
      en: "Course and internship applications are open. Apply on the Academy page.",
      rw: "Kwiyandikisha mu masomo no kwimenyereza umwuga birafunguye.",
      fr: "Cours et stages : les candidatures sont ouvertes, page Académie.",
      sw: "Maombi ya kozi na mafunzo kwa vitendo yamefunguliwa, ukurasa wa Akademia.",
      es: "Cursos y prácticas: solicitudes abiertas en la página Academia.",
      pt: "Cursos e estágios: candidaturas abertas na página Academia.",
      ar: "باب التقديم للدورات والتدريب الميداني مفتوح في صفحة الأكاديمية.",
      zh: "课程和实习现已开放申请，请前往学院页面。",
    },
  },
  {
    name: "Educatum pilot",
    text: {
      en: "Schools: run and mark exams with less paper. Request an Educatum pilot.",
      rw: "Mashuri: koresha kandi ukosore ibizamini ku mpapuro nke. Saba igerageza rya Educatum.",
      fr: "Écoles : des examens avec moins de papier. Demandez un pilote Educatum.",
      sw: "Shule: endesha na usahihishe mitihani kwa karatasi chache. Omba majaribio ya Educatum.",
      es: "Escuelas: exámenes con menos papel. Soliciten un piloto de Educatum.",
      pt: "Escolas: exames com menos papel. Peçam um piloto do Educatum.",
      ar: "إلى المدارس: امتحانات بأوراق أقل. اطلبوا تجربة Educatum.",
      zh: "致学校：用更少的纸张考试和阅卷，欢迎申请 Educatum 试点。",
    },
  },
  {
    name: "Umuhanda Prep",
    text: {
      en: "Learner drivers: Umuhanda Prep is on its way. Join the list.",
      rw: "Abiga gutwara ibinyabiziga: Umuhanda Prep iri hafi kuza. Iyandikishe ku rutonde.",
      fr: "Futurs conducteurs : Umuhanda Prep arrive bientôt. Inscrivez-vous sur la liste.",
      sw: "Wanaojifunza udereva: Umuhanda Prep inakuja. Jiunge na orodha.",
      es: "Futuros conductores: Umuhanda Prep llegará pronto. Apúntese a la lista.",
      pt: "Futuros condutores: o Umuhanda Prep está a chegar. Inscreva-se na lista.",
      ar: "إلى متعلمي القيادة: Umuhanda Prep قادم قريبًا. انضموا إلى القائمة.",
      zh: "学车的朋友：Umuhanda Prep 即将推出，欢迎加入名单。",
    },
  },
];
