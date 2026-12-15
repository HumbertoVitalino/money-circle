// Intent 261211 (FR1.3, FR2, FR3, NFR6): the public landing page at "/" for visitors without a
// session. Server component, outside the AppShell. Every text is in landing-content.ts; every image
// is served by the app itself (NFR1). On purpose there are no testimonials, ratings, user counts,
// prices or promotions, which the product does not have.
// Intent 261214, U2 (FR5.1 to FR5.6, FR9.1, NFR7): the Aconchego design of refined-mockups. The
// opening has the broad message in the hand-lettered font and the kitten lying down on a patch of
// sand; right below, the fair split in a sand band with the simulator; then the three features with
// the brand's icons and the real screenshots, "E mais", privacy on the card, the questions, the
// closing and the footer. One highlight colour per block: the apricot is only on the buttons that
// create an account (and on the simulator's bar, in its own block). Only the tokens and the named
// scale of U1. The opening is drawn on the server, in the first part of the response: its title is
// the largest element of the screen (the LCP) and the kitten is inline SVG, with no image and no
// script. The simulator is the page's interactive part; nothing here goes into a shared context.
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { BrandMascot } from "@/ui-kit/BrandMascot/BrandMascot";
import { buttonVariants } from "@/ui-kit/Button/Button";
import { Icon } from "@/ui-kit/Icon/Icon";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import {
  LANDING_CLOSING,
  LANDING_CTA,
  LANDING_FAQ,
  LANDING_FAQ_TITLE,
  LANDING_FEATURES,
  LANDING_FOOTER,
  LANDING_HELP,
  LANDING_HERO,
  LANDING_LINKS,
  LANDING_MORE,
  LANDING_PRIVACY,
  LANDING_ROUTES,
  LANDING_SCREEN_ALT,
  LANDING_SPLIT_BAND,
  type LandingFeature,
  type LandingScreenId,
} from "./landing-content";
import { LandingHeader } from "./LandingHeader";
import { LANDING_SCREEN_IMAGES } from "./screens";
import { SplitSimulator } from "./SplitSimulator";

const CONTAINER = "mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-10";
/** The apricot pill: only the actions that create an account (FR5.1, decision 7). */
const CTA_SIGNUP = cn(buttonVariants({ variant: "accent" }), "h-12 px-7 text-base");
const CTA_SIGNIN = cn(buttonVariants({ variant: "outline" }), "h-12 px-7 text-base");
const TEXT_LINK =
  "font-medium text-foreground underline decoration-foreground/40 underline-offset-4 transition-colors hover:decoration-foreground";
const SECTION_TITLE = "type-title text-balance md:text-4xl";
const LEAD = "type-body text-muted-foreground md:text-lg md:leading-8";

/** The year in Brasília, for the footer. */
function currentYear(now = new Date()): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
  }).format(now);
}

/** A screenshot in a phone frame drawn in CSS (no image from outside the site). */
function Phone({ screen }: { screen: LandingScreenId }) {
  return (
    <div className="relative w-[min(64vw,240px)] shrink-0 rounded-[2.2rem] bg-(--night-950) p-[8px] ring-1 ring-border">
      {/* The front camera, as on the phone the screenshots come from. */}
      <span
        aria-hidden="true"
        className="absolute top-[15px] left-1/2 z-10 size-[8px] -translate-x-1/2 rounded-full bg-(--night-950)"
      />
      <Image
        src={LANDING_SCREEN_IMAGES[screen]}
        alt={LANDING_SCREEN_ALT[screen]}
        sizes="(min-width: 1024px) 240px, 64vw"
        data-testid={`landing-screen-${screen}`}
        className="h-auto w-full rounded-[1.75rem]"
      />
    </div>
  );
}

function Header() {
  return (
    <LandingHeader>
      <div className={cn(CONTAINER, "flex h-16 items-center justify-between gap-2 md:h-20")}>
        <Link
          href={LANDING_ROUTES.home}
          aria-label="Orçabeto, início"
          data-testid="landing-brand"
          className="shrink-0 rounded-md [&_span]:text-xl [&_span]:leading-7 [&_svg]:size-8"
        >
          <BrandLockup />
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          {/* interaction-spec.md: the theme button comes before "Entrar". Intent 261214 (FR4.1): on
              the phone the header is the signature and the theme button; the same two actions are
              right below, in the opening of the page. */}
          <ThemeToggle />
          <nav aria-label="Conta" className="hidden items-center gap-2 sm:flex">
            <Link
              href={LANDING_ROUTES.signin}
              data-testid="landing-header-signin"
              className={cn(buttonVariants({ variant: "ghost" }), "h-11 px-4")}
            >
              {LANDING_CTA.signin}
            </Link>
            {/* FR5.6: the whole label, with its spaces, in one text. */}
            <Link
              href={LANDING_ROUTES.signup}
              data-testid="landing-header-signup"
              className={cn(buttonVariants({ variant: "accent" }), "h-11 px-5")}
            >
              {LANDING_CTA.signup}
            </Link>
          </nav>
        </div>
      </div>
    </LandingHeader>
  );
}

function Hero() {
  const [firstLine, secondLine] = LANDING_HERO.titleLines;
  return (
    <section
      aria-labelledby="landing-hero-title"
      data-testid="landing-hero"
      className="pt-8 pb-16 sm:pt-12 md:pb-24 lg:pt-16 lg:pb-28"
    >
      <div className={cn(CONTAINER, "grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-x-10")}>
        <div className="flex flex-col items-start gap-6 lg:col-span-7">
          {/* FR5.2: two sentences, highlighted only by the hand-lettered font (decision 7). */}
          <h1 id="landing-hero-title" className="type-display tracking-[-0.02em] text-balance">
            <span className="block">{firstLine}</span> <span className="block">{secondLine}</span>
          </h1>
          <p className={cn(LEAD, "max-w-[42ch] md:text-xl")} data-testid="landing-hero-support">
            {LANDING_HERO.support}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href={LANDING_ROUTES.signup} data-testid="landing-signup" className={CTA_SIGNUP}>
              {LANDING_CTA.signup}
            </Link>
            <Link href={LANDING_ROUTES.signin} data-testid="landing-signin" className={CTA_SIGNIN}>
              {LANDING_CTA.signin}
            </Link>
          </div>
          <ul
            data-testid="landing-guarantees"
            className="flex flex-wrap gap-x-5 gap-y-2 type-caption text-muted-foreground"
          >
            {LANDING_HERO.guarantees.map((guarantee) => (
              <li key={guarantee} className="flex items-center gap-1.5">
                <Icon name="done" className="size-4" />
                {guarantee}
              </li>
            ))}
          </ul>
        </div>
        {/* FR9.1: the kitten lying down, decorative, on a patch of sand: on the right from 1024 px
            (about 40% of the width), below the text on the phone. BrandMascot moves her tail only
            when the person did not ask for less motion. */}
        <div
          data-testid="landing-hero-mascot"
          className="mx-auto grid aspect-square w-full max-w-[280px] place-items-center rounded-[50%_46%_52%_44%] bg-muted sm:max-w-[340px] lg:col-span-5 lg:max-w-none"
        >
          <BrandMascot pose="lying" className="h-auto w-[84%]" />
        </div>
      </div>
    </section>
  );
}

function SplitBand() {
  return (
    <section
      aria-labelledby="landing-split-title"
      data-testid="landing-split-band"
      className="bg-muted py-16 md:py-24"
    >
      <div className={cn(CONTAINER, "grid gap-10 md:grid-cols-2 md:items-center lg:gap-16")}>
        <div className="flex flex-col gap-5" data-testid="landing-split-text">
          <h2 id="landing-split-title" className={SECTION_TITLE}>
            {LANDING_SPLIT_BAND.title}
          </h2>
          <p className={cn(LEAD, "max-w-[44ch]")}>{LANDING_SPLIT_BAND.text}</p>
        </div>
        <SplitSimulator />
      </div>
    </section>
  );
}

function Feature({ item }: { item: LandingFeature }) {
  const titleId = `landing-${item.feature}-title`;
  return (
    <article
      aria-labelledby={titleId}
      data-testid={`landing-feature-${item.feature}`}
      className="flex flex-col gap-4"
    >
      <span
        data-testid={`landing-feature-${item.feature}-icon`}
        className="grid size-12 place-items-center rounded-field bg-muted"
      >
        <Icon name={item.icon} className="size-6" />
      </span>
      <h2 id={titleId} className="type-title text-balance">
        {item.title}
      </h2>
      <p className="type-body text-muted-foreground">{item.text}</p>
      <div className="flex justify-center pt-4 lg:mt-auto">
        <Phone screen={item.screen} />
      </div>
    </article>
  );
}

function Features() {
  return (
    <section data-testid="landing-features" className="py-20 md:py-28">
      <div className={cn(CONTAINER, "grid gap-16 lg:grid-cols-3 lg:gap-10")}>
        {LANDING_FEATURES.map((item) => (
          <Feature key={item.feature} item={item} />
        ))}
      </div>
    </section>
  );
}

function More() {
  return (
    <section
      aria-labelledby="landing-more-title"
      data-testid="landing-more"
      className="border-t border-border py-20 md:py-28"
    >
      <div className={cn(CONTAINER, "grid items-center gap-12 lg:grid-cols-12 lg:gap-x-10")}>
        <div className="flex flex-col gap-6 lg:col-span-7">
          <h2 id="landing-more-title" className={SECTION_TITLE}>
            {LANDING_MORE.title}
          </h2>
          <p className="type-section text-muted-foreground md:text-2xl md:leading-9">
            {LANDING_MORE.items.map((item, index) => (
              <span key={item.id} data-testid={`landing-feature-${item.id}`}>
                {index > 0 ? " " : null}
                <span className="text-foreground">{item.lead}</span>
                {item.rest}
              </span>
            ))}
          </p>
        </div>
        <div className="flex justify-center lg:col-span-4 lg:col-start-9">
          <Phone screen="painel" />
        </div>
      </div>
    </section>
  );
}

function Privacy() {
  return (
    <section
      aria-labelledby="landing-privacy-title"
      data-testid="landing-section-privacidade"
      // Intent 261214 (FR5.1): on the card instead of the inverted section, so each block keeps a
      // single highlight colour.
      className="bg-card py-20 text-card-foreground md:py-28"
    >
      <div className={cn(CONTAINER, "flex flex-col gap-12 md:gap-16")}>
        <h2 id="landing-privacy-title" className={cn(SECTION_TITLE, "max-w-[18ch]")}>
          {LANDING_PRIVACY.title}
        </h2>
        <ul className="grid gap-10 md:grid-cols-3" data-testid="landing-privacy">
          {LANDING_PRIVACY.facts.map((fact) => (
            <li
              key={fact.id}
              data-testid={`landing-privacy-${fact.id}`}
              className="flex flex-col gap-3 border-t border-border pt-6"
            >
              <h3 className="type-section md:text-xl">{fact.title}</h3>
              <p className="type-body text-muted-foreground md:text-lg">{fact.text}</p>
            </li>
          ))}
        </ul>
        <p className="type-body text-muted-foreground">
          {LANDING_PRIVACY.linksBefore}{" "}
          <Link
            href={LANDING_ROUTES.privacy}
            data-testid="landing-privacy-policy"
            className={TEXT_LINK}
          >
            {LANDING_LINKS.privacy.toLowerCase()}
          </Link>{" "}
          {LANDING_PRIVACY.linksBetween}{" "}
          <Link
            href={LANDING_ROUTES.terms}
            data-testid="landing-privacy-terms"
            className={TEXT_LINK}
          >
            {LANDING_LINKS.terms.toLowerCase()}
          </Link>
          .
        </p>
      </div>
    </section>
  );
}

function Faq({ contactEmail }: { contactEmail: string | null }) {
  return (
    <section
      aria-labelledby="landing-faq-title"
      data-testid="landing-section-perguntas"
      className="py-20 md:py-28"
    >
      <div className={cn(CONTAINER, "grid gap-12 lg:grid-cols-12 lg:gap-x-10")}>
        <h2
          id="landing-faq-title"
          className={cn(SECTION_TITLE, "lg:sticky lg:top-28 lg:col-span-4 lg:self-start")}
        >
          {LANDING_FAQ_TITLE}
        </h2>
        <div className="flex flex-col gap-14 lg:col-span-7 lg:col-start-6">
          <div className="border-t border-border">
            {LANDING_FAQ.map((item) => (
              <details
                key={item.id}
                className="group border-b border-border"
                data-testid={`landing-faq-${item.id}`}
              >
                <summary
                  data-testid={`landing-faq-${item.id}-question`}
                  className="flex min-h-12 cursor-pointer list-none items-start justify-between gap-6 py-6 text-left type-section md:text-xl [&::-webkit-details-marker]:hidden"
                >
                  {item.question}
                  {/* A plus that turns into a minus when the answer is open. */}
                  <span aria-hidden="true" className="relative mt-1 size-4 shrink-0">
                    <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-current" />
                    <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-current transition-transform duration-300 group-open:scale-y-0" />
                  </span>
                </summary>
                <p
                  className="max-w-[60ch] pb-7 type-body text-muted-foreground md:text-lg md:leading-8"
                  data-testid={`landing-faq-${item.id}-answer`}
                >
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
          <div className="flex flex-col gap-2" data-testid="landing-help">
            <h3 className="type-section">{LANDING_HELP.title}</h3>
            <p className="type-body text-muted-foreground">
              <Link
                href={LANDING_ROUTES.privacy}
                data-testid="landing-help-policy"
                className={TEXT_LINK}
              >
                {LANDING_HELP.policyText}
              </Link>
              {contactEmail ? (
                <>
                  {` ${LANDING_HELP.contactLead} `}
                  <a
                    href={`mailto:${contactEmail}`}
                    data-testid="landing-help-contact"
                    className={TEXT_LINK}
                  >
                    {contactEmail}
                  </a>
                </>
              ) : null}
              .
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section
      aria-labelledby="landing-closing-title"
      data-testid="landing-closing"
      className="border-t border-border py-20 md:py-28"
    >
      <div className={cn(CONTAINER, "flex flex-col items-start gap-8")}>
        <h2 id="landing-closing-title" className={cn(SECTION_TITLE, "max-w-[18ch]")}>
          {LANDING_CLOSING.title}
        </h2>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link
            href={LANDING_ROUTES.signup}
            data-testid="landing-signup-bottom"
            className={CTA_SIGNUP}
          >
            {LANDING_CTA.signup}
          </Link>
          <p className="type-caption text-muted-foreground" data-testid="landing-microcopy">
            {LANDING_CTA.microcopy}
          </p>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const links = [
    { href: LANDING_ROUTES.signin, label: LANDING_LINKS.signin, testId: "landing-footer-signin" },
    { href: LANDING_ROUTES.signup, label: LANDING_LINKS.signup, testId: "landing-footer-signup" },
    {
      href: LANDING_ROUTES.privacy,
      label: LANDING_LINKS.privacy,
      testId: "landing-footer-privacy",
    },
    { href: LANDING_ROUTES.terms, label: LANDING_LINKS.terms, testId: "landing-footer-terms" },
  ];
  return (
    <footer className="border-t border-border py-12">
      <div className={cn(CONTAINER, "flex flex-col gap-8 md:flex-row md:justify-between")}>
        <div className="flex flex-col gap-2 [&_span]:text-2xl [&_span]:leading-8 [&_svg]:size-9">
          <BrandLockup />
          <p className="type-caption text-muted-foreground">{LANDING_FOOTER.positioning}</p>
        </div>
        <nav aria-label={LANDING_FOOTER.legalNav}>
          <ul className="flex flex-col gap-3 text-sm sm:flex-row sm:flex-wrap sm:gap-6">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} data-testid={link.testId} className={TEXT_LINK}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className={cn(CONTAINER, "mt-10 text-xs text-muted-foreground")}>
        © {currentYear()} Orçabeto
      </p>
    </footer>
  );
}

export function LandingPage({ contactEmail }: { contactEmail: string | null }) {
  return (
    // The bottom space keeps the end of the page clear of the cookie notice
    // (`--bottom-nav-offset`, src/app/globals.css).
    <div
      className="flex min-h-dvh flex-col pb-[var(--bottom-nav-offset,0px)]"
      data-testid="landing-page"
    >
      <Header />
      <main className="flex-1">
        <Hero />
        <SplitBand />
        <Features />
        <More />
        <Privacy />
        <Faq contactEmail={contactEmail} />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
