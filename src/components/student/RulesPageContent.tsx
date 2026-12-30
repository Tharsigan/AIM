"use client";

import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarDays,
  Clock3,
  FileCheck2,
  LockKeyhole,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { RulesAcknowledgment } from "@/components/student/RulesAcknowledgment";
import { useI18n } from "@/i18n/provider";
import { CURRENT_RULES_VERSION } from "@/lib/rules-acknowledgment";

type LocaleCopy = { en: string; ta: string };
interface RuleCard {
  title: LocaleCopy;
  description: LocaleCopy;
  icon: LucideIcon;
  badge?: LocaleCopy;
}

const importantRules: RuleCard[] = [
  {
    title: { en: "Protect your account", ta: "உங்கள் கணக்கைப் பாதுகாக்கவும்" },
    description: {
      en: "Keep your sign-in credentials confidential. You are responsible for your account’s use and must use the platform respectfully.",
      ta: "உங்கள் உள்நுழைவு விவரங்களை இரகசியமாக வைத்திருங்கள். உங்கள் கணக்கின் பயன்பாட்டிற்கு நீங்களே பொறுப்பாவீர்கள்; தளத்தை மரியாதையுடன் பயன்படுத்த வேண்டும்.",
    },
    icon: LockKeyhole,
    badge: { en: "REQUIRED", ta: "கட்டாயம்" },
  },
  {
    title: { en: "Follow the Daily Paper schedule", ta: "தினசரி வினாத்தாள் அட்டவணையைப் பின்பற்றுங்கள்" },
    description: {
      en: "Daily Papers are limited to one submission per subject for each Sri Lanka calendar day. Answers unlock at 8:00 AM Sri Lanka time the following day.",
      ta: "இலங்கை நாட்காட்டி நாளொன்றுக்கு ஒவ்வொரு பாடத்திற்கும் ஒரு தினசரி வினாத்தாளை மட்டுமே சமர்ப்பிக்கலாம். விடைகள் அடுத்த நாள் இலங்கை நேரப்படி காலை 8:00 மணிக்கு திறக்கப்படும்.",
    },
    icon: CalendarDays,
    badge: { en: "DAILY", ta: "தினசரி" },
  },
  {
    title: { en: "Submit genuine practice results", ta: "உண்மையான பயிற்சி முடிவுகளைச் சமர்ப்பிக்கவும்" },
    description: {
      en: "A Daily Paper or PDF practice record cannot be submitted again after its first submission. Enter your practice marks accurately.",
      ta: "ஒருமுறை சமர்ப்பித்த தினசரி வினாத்தாள் அல்லது PDF பயிற்சிப் பதிவை மீண்டும் சமர்ப்பிக்க முடியாது. உங்கள் பயிற்சி மதிப்பெண்களைத் துல்லியமாகப் பதிவு செய்யுங்கள்.",
    },
    icon: FileCheck2,
    badge: { en: "IMPORTANT", ta: "முக்கியம்" },
  },
  {
    title: { en: "Use learning materials personally", ta: "கற்றல் வளங்களைத் தனிப்பட்ட கல்விக்காகப் பயன்படுத்துங்கள்" },
    description: {
      en: "MCQs, PDF papers, and video lessons are for personal GCE A/L preparation. Commercial redistribution is prohibited.",
      ta: "MCQ வினாக்கள், PDF வினாத்தாள்கள் மற்றும் காணொளிப் பாடங்கள் தனிப்பட்ட GCE A/L தேர்வுத் தயாரிப்புக்காக வழங்கப்படுகின்றன. வணிக நோக்கில் மறுவிநியோகம் செய்யக் கூடாது.",
    },
    icon: BookOpen,
    badge: { en: "NOTICE", ta: "அறிவிப்பு" },
  },
];

const categories: {
  title: LocaleCopy;
  description: LocaleCopy;
  rules: RuleCard[];
}[] = [
  {
    title: { en: "General Platform Rules", ta: "தளத்திற்கான பொதுவிதிகள்" },
    description: {
      en: "Use AIM to support focused and fair GCE A/L learning.",
      ta: "கவனமான மற்றும் நியாயமான GCE A/L கற்றலுக்கு AIM-ஐப் பயன்படுத்துங்கள்.",
    },
    rules: [
      {
        title: { en: "Educational purpose", ta: "கல்விப் பயன்பாடு" },
        description: {
          en: "AIM’s MCQs, PDF papers, and video lessons are provided for personal GCE A/L educational preparation.",
          ta: "AIM-இன் MCQ வினாக்கள், PDF வினாத்தாள்கள் மற்றும் காணொளிப் பாடங்கள் தனிப்பட்ட GCE A/L கல்வித் தயாரிப்புக்காக வழங்கப்படுகின்றன.",
        },
        icon: BookOpen,
      },
      {
        title: { en: "Respectful use", ta: "மரியாதையான பயன்பாடு" },
        description: {
          en: "Students are responsible for using the platform respectfully and maintaining a fair learning environment.",
          ta: "தளத்தை மரியாதையுடன் பயன்படுத்துவதற்கும் நியாயமான கற்றல் சூழலைப் பேணுவதற்கும் மாணவர்கள் பொறுப்பாவார்கள்.",
        },
        icon: UserRoundCheck,
      },
    ],
  },
  {
    title: { en: "Student Account & Security", ta: "மாணவர் கணக்கும் பாதுகாப்பும்" },
    description: {
      en: "Account access is tied to your authenticated AIM student profile.",
      ta: "கணக்கு அணுகல் உங்கள் அங்கீகரிக்கப்பட்ட AIM மாணவர் சுயவிவரத்துடன் இணைக்கப்பட்டுள்ளது.",
    },
    rules: [
      {
        title: { en: "Credential confidentiality", ta: "உள்நுழைவு விவரங்களின் இரகசியம்" },
        description: {
          en: "Keep your account sign-in details confidential. AIM uses authenticated accounts and access controls to protect student records.",
          ta: "உங்கள் கணக்கு உள்நுழைவு விவரங்களை இரகசியமாக வைத்திருங்கள். மாணவர் பதிவுகளைப் பாதுகாக்க AIM அங்கீகரிக்கப்பட்ட கணக்குகளையும் அணுகல் கட்டுப்பாடுகளையும் பயன்படுத்துகிறது.",
        },
        icon: ShieldCheck,
      },
      {
        title: { en: "Account access", ta: "கணக்கு அணுகல்" },
        description: {
          en: "Protected student learning features require an active student account. Account status and platform role are checked by AIM.",
          ta: "பாதுகாக்கப்பட்ட மாணவர் கற்றல் அம்சங்களைப் பயன்படுத்த செயலில் உள்ள மாணவர் கணக்கு தேவை. கணக்கு நிலையும் தளப் பொறுப்பும் AIM மூலம் சரிபார்க்கப்படும்.",
        },
        icon: LockKeyhole,
      },
    ],
  },
  {
    title: { en: "Daily MCQ Challenges & Answer Timing", ta: "தினசரி MCQ சவால்களும் விடை நேரமும்" },
    description: {
      en: "Daily practice and answer availability follow the existing release rules.",
      ta: "தினசரிப் பயிற்சியும் விடைகள் கிடைக்கும் நேரமும் நடைமுறையிலுள்ள வெளியீட்டு விதிகளைப் பின்பற்றும்.",
    },
    rules: [
      {
        title: { en: "Daily Paper limit", ta: "தினசரி வினாத்தாள் வரம்பு" },
        description: {
          en: "The Daily Paper flow allows one paper submission per subject for each Sri Lanka calendar day. Physics and Chemistry are tracked independently.",
          ta: "இலங்கை நாட்காட்டி நாளொன்றுக்கு ஒவ்வொரு பாடத்திற்கும் ஒரு வினாத்தாளைச் சமர்ப்பிக்கலாம். இயற்பியல் மற்றும் இரசாயனவியல் தனித்தனியாகக் கண்காணிக்கப்படுகின்றன.",
        },
        icon: CalendarDays,
      },
      {
        title: { en: "Daily Paper answer release", ta: "தினசரி வினாத்தாள் விடைகள் வெளியீடு" },
        description: {
          en: "Daily Paper answers become available at 8:00 AM Sri Lanka time on the day after submission.",
          ta: "தினசரி வினாத்தாளின் விடைகள் சமர்ப்பித்த மறுநாள் இலங்கை நேரப்படி காலை 8:00 மணிக்கு கிடைக்கும்.",
        },
        icon: Clock3,
      },
      {
        title: { en: "Challenge release timing", ta: "சவால் விடைகள் வெளியீட்டு நேரம்" },
        description: {
          en: "The separate challenge data model uses each challenge’s configured answer-release time; its database default is 12 hours. This is distinct from the Daily Paper 8:00 AM schedule.",
          ta: "தனியான சவால் தரவமைப்பு ஒவ்வொரு சவாலுக்கும் அமைக்கப்பட்ட விடை வெளியீட்டு நேரத்தைப் பயன்படுத்துகிறது; தரவுத்தளத்தின் இயல்புநேரம் 12 மணிநேரம். இது தினசரி வினாத்தாளின் காலை 8:00 மணி அட்டவணையிலிருந்து வேறுபட்டது.",
        },
        icon: Clock3,
      },
      {
        title: { en: "One submission", ta: "ஒருமுறை சமர்ப்பித்தல்" },
        description: {
          en: "A submitted daily challenge cannot be submitted again for the same student and challenge.",
          ta: "ஒரு மாணவர் சமர்ப்பித்த தினசரி சவாலை அதே சவாலுக்காக மீண்டும் சமர்ப்பிக்க முடியாது.",
        },
        icon: FileCheck2,
      },
    ],
  },
  {
    title: { en: "PDF Library & Practice", ta: "PDF நூலகமும் பயிற்சியும்" },
    description: {
      en: "Published content and unit access determine which materials are available.",
      ta: "வெளியிடப்பட்ட உள்ளடக்கமும் அலகு அணுகலும் கிடைக்கும் கற்றல் வளங்களைத் தீர்மானிக்கின்றன.",
    },
    rules: [
      {
        title: { en: "Published materials", ta: "வெளியிடப்பட்ட வளங்கள்" },
        description: {
          en: "Only published learning content is available to students. A stored Drive folder or file by itself does not grant student access.",
          ta: "வெளியிடப்பட்ட கற்றல் உள்ளடக்கம் மட்டுமே மாணவர்களுக்குக் கிடைக்கும். Drive கோப்புறை அல்லது கோப்பு சேமிக்கப்பட்டிருப்பது மட்டும் மாணவர் அணுகலை வழங்காது.",
        },
        icon: BookOpen,
      },
      {
        title: { en: "Unit progression", ta: "அலகு முன்னேற்றம்" },
        description: {
          en: "Normal unit access follows the student’s starting unit and sequential completion rules. Additional units require an approved access grant.",
          ta: "சாதாரண அலகு அணுகல் மாணவர் தொடங்கும் அலகையும் தொடர்ச்சியான நிறைவு விதிகளையும் பின்பற்றும். கூடுதல் அலகுகளுக்கு அங்கீகரிக்கப்பட்ட அணுகல் வழங்கல் தேவை.",
        },
        icon: ShieldCheck,
      },
      {
        title: { en: "Practice records", ta: "பயிற்சிப் பதிவுகள்" },
        description: {
          en: "PDF practice marks are recorded against the relevant material and contribute to student progress. Existing records are not a resubmission path.",
          ta: "PDF பயிற்சி மதிப்பெண்கள் தொடர்புடைய வளத்துடன் பதிவு செய்யப்பட்டு மாணவர் முன்னேற்றத்தில் சேர்க்கப்படும். ஏற்கனவே உள்ள பதிவுகளை மீண்டும் சமர்ப்பிக்க முடியாது.",
        },
        icon: FileCheck2,
      },
    ],
  },
  {
    title: { en: "Performance Tracking", ta: "செயல்திறன் கண்காணிப்பு" },
    description: {
      en: "The dashboard uses submitted learning activity to show progress.",
      ta: "சமர்ப்பிக்கப்பட்ட கற்றல் செயல்பாடுகளைப் பயன்படுத்தி கட்டுப்பாட்டகம் முன்னேற்றத்தைக் காட்டுகிறது.",
    },
    rules: [
      {
        title: { en: "Progress metrics", ta: "முன்னேற்ற அளவீடுகள்" },
        description: {
          en: "AIM uses quiz submissions and self-recorded PDF practice marks to calculate learning progress, streaks, and unit-level performance.",
          ta: "கற்றல் முன்னேற்றம், தொடர்ச்சியான பயிற்சி நாட்கள் மற்றும் அலகு வாரியான செயல்திறனைக் கணக்கிட வினாடி வினா சமர்ப்பிப்புகளையும் சுயமாகப் பதிவு செய்யப்பட்ட PDF பயிற்சி மதிப்பெண்களையும் AIM பயன்படுத்துகிறது.",
        },
        icon: BarChart3,
      },
      {
        title: { en: "Submission history", ta: "சமர்ப்பிப்பு வரலாறு" },
        description: {
          en: "Submitted records are associated with your student account and are used to display your learning history and statistics.",
          ta: "சமர்ப்பிக்கப்பட்ட பதிவுகள் உங்கள் மாணவர் கணக்குடன் இணைக்கப்பட்டு, கற்றல் வரலாறும் புள்ளிவிவரங்களும் காட்டப் பயன்படுகின்றன.",
        },
        icon: FileCheck2,
      },
    ],
  },
  {
    title: { en: "Learning Materials & Privacy", ta: "கற்றல் வளங்களும் தனியுரிமையும்" },
    description: {
      en: "Respect AIM content and understand how student learning data is used.",
      ta: "AIM உள்ளடக்கத்தை மதித்து, மாணவர் கற்றல் தரவு எவ்வாறு பயன்படுத்தப்படுகிறது என்பதை அறிந்துகொள்ளுங்கள்.",
    },
    rules: [
      {
        title: { en: "No commercial redistribution", ta: "வணிக நோக்கிலான மறுவிநியோகம் தடை" },
        description: {
          en: "Do not commercially redistribute AIM MCQs, PDF papers, or video lessons.",
          ta: "AIM MCQ வினாக்கள், PDF வினாத்தாள்கள் அல்லது காணொளிப் பாடங்களை வணிக நோக்கில் மறுவிநியோகம் செய்யக் கூடாது.",
        },
        icon: AlertTriangle,
      },
      {
        title: { en: "Student data", ta: "மாணவர் தரவு" },
        description: {
          en: "Student data supports progress tracking, streaks, unit accuracy, and account security. AIM’s Privacy Policy states that student data is not sold or shared with third parties.",
          ta: "முன்னேற்றக் கண்காணிப்பு, தொடர்ச்சியான பயிற்சி நாட்கள், அலகு துல்லியம் மற்றும் கணக்குப் பாதுகாப்புக்கு மாணவர் தரவு பயன்படுகிறது. மாணவர் தரவு மூன்றாம் தரப்பினருக்கு விற்கப்படவோ பகிரப்படவோ மாட்டாது என AIM தனியுரிமைக் கொள்கை கூறுகிறது.",
        },
        icon: ShieldCheck,
      },
    ],
  },
];

function RuleCardView({
  rule,
  locale,
}: {
  rule: RuleCard;
  locale: "en" | "ta";
}) {
  const Icon = rule.icon;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#293140] dark:bg-[#171B24]">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-900 dark:bg-[#202938] dark:text-[#F1F5F9]">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-navy-900 dark:text-[#F1F5F9]">
              {rule.title[locale]}
            </h3>
            {rule.badge && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                {rule.badge[locale]}
              </span>
            )}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-[#A1AAB8]">
            {rule.description[locale]}
          </p>
        </div>
      </div>
    </article>
  );
}

export function RulesPageContent({ returnTo }: { returnTo: string }) {
  const { locale } = useI18n();
  const text = (en: string, ta: string) => (locale === "ta" ? ta : en);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 dark:bg-[#0B0D12] sm:px-6 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 border-b border-slate-200 pb-8 dark:border-[#293140]">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-navy-700 dark:text-navy-300">
            {text("AIM · Student guidance", "AIM · மாணவர் வழிகாட்டி")}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-navy-950 dark:text-[#F1F5F9] sm:text-4xl">
            {text("Rules & Regulations", "விதிமுறைகளும் ஒழுங்குகளும்")}
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-slate-600 dark:text-[#A1AAB8]">
            {text(
              "Your guide to using AIM responsibly, practicing effectively, and getting the best learning experience.",
              "AIM-ஐப் பொறுப்புடன் பயன்படுத்தவும், திறம்படப் பயிற்சி செய்யவும், சிறந்த கற்றல் அனுபவத்தைப் பெறவும் உதவும் வழிகாட்டி."
            )}
          </p>
          <p className="mt-4 text-xs text-slate-500 dark:text-[#778294]">
            {text("Last updated: December 2026", "இறுதிப் புதுப்பிப்பு: டிசம்பர் 2026")} ·{" "}
            {text("Rules version", "விதிமுறை பதிப்பு")} {CURRENT_RULES_VERSION}
          </p>
        </header>

        <RulesAcknowledgment returnTo={returnTo} />

        <section aria-labelledby="important-rules-title" className="mb-12">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-300">
              {text("Start here", "முதலில் கவனிக்கவும்")}
            </p>
            <h2
              id="important-rules-title"
              className="mt-1 text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]"
            >
              {text("Important rules", "முக்கிய விதிகள்")}
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {importantRules.map((rule) => (
              <RuleCardView key={rule.title.en} rule={rule} locale={locale} />
            ))}
          </div>
        </section>

        <section aria-labelledby="complete-rules-title" className="space-y-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-navy-700 dark:text-navy-300">
              {text("Full guidance", "முழுமையான வழிகாட்டி")}
            </p>
            <h2
              id="complete-rules-title"
              className="mt-1 text-2xl font-bold text-navy-900 dark:text-[#F1F5F9]"
            >
              {text("Complete Rules & Regulations", "முழுமையான விதிமுறைகளும் ஒழுங்குகளும்")}
            </h2>
          </div>
          {categories.map((category, index) => (
            <section
              key={category.title.en}
              aria-labelledby={`rules-category-${index}`}
            >
              <div className="mb-4">
                <h3
                  id={`rules-category-${index}`}
                  className="text-lg font-semibold text-navy-900 dark:text-[#F1F5F9]"
                >
                  {category.title[locale]}
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-[#A1AAB8]">
                  {category.description[locale]}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {category.rules.map((rule) => (
                  <RuleCardView
                    key={rule.title.en}
                    rule={rule}
                    locale={locale}
                  />
                ))}
              </div>
            </section>
          ))}
        </section>

        <footer className="mt-12 rounded-2xl border border-navy-200 bg-white p-6 text-center shadow-sm dark:border-[#293140] dark:bg-[#171B24]">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            <UserRoundCheck className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-navy-900 dark:text-[#F1F5F9]">
            {text("Learn fairly. Practice consistently.", "நியாயமாகக் கற்கவும். தொடர்ச்சியாகப் பயிற்சி செய்யவும்.")}
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-[#A1AAB8]">
            {text(
              "Please follow AIM’s existing platform rules and use learning resources responsibly. For additional details, refer to the current Terms & Conditions and Privacy Policy.",
              "AIM-இன் நடைமுறையிலுள்ள தள விதிகளைப் பின்பற்றி கற்றல் வளங்களைப் பொறுப்புடன் பயன்படுத்துங்கள். கூடுதல் விவரங்களுக்கு தற்போதைய விதிமுறைகள் மற்றும் தனியுரிமைக் கொள்கையைப் பார்க்கவும்."
            )}
          </p>
        </footer>
      </div>
    </main>
  );
}
