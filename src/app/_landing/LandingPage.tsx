// Intent 261211 (FR1.3, FR2, FR3, NFR6): the public landing page at "/" for visitors without a
// session, aimed at couples who share the house bills. Server component, outside the AppShell.
// Step 18 of the plan: an editorial page instead of a SaaS template. A point of view said plainly
// in large hand-lettered type, the math shown by a real simulator in the opening, the product large with
// one idea per section, one full-bleed section in the opposite tone for privacy, and a lot of
// space. Only the brand tokens: the dark section is the foreground and background swapped, so it
// is dark in the light theme and light in the dark one. Every text is in landing-content.ts; every
// image is served by the app itself (NFR1). On purpose there are no testimonials, ratings, user
// counts, prices or promotions, which the product does not have.
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { buttonVariants } from "@/ui-kit/Button/Button";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import {
  LANDING_CLOSING,
  LANDING_CTA,
  LANDING_FAQ,
  LANDING_FAQ_TITLE,
  LANDING_FOOTER,
  LANDING_HELP,
  LANDING_HERO,
  LANDING_LINKS,
  LANDING_MORE,
  LANDING_PRIVACY,
  LANDING_SCREEN_ALT,
  LANDING_SHOWCASE,
  type LandingScreenId,
  type LandingShowcase,
} from "./landing-content";
import { LandingHeader } from "./LandingHeader";
import { LANDING_SCREEN_IMAGES } from "./screens";
import { SplitSimulator } from "./SplitSimulator";

const CONTAINER = "mx-auto w-full max-w-[1200px] px-5 sm:px-8 lg:px-10";
const GRID = "grid gap-12 lg:grid-cols-12 lg:gap-x-10";
const CTA_LARGE = cn(buttonVariants({ variant: "primary" }), "h-12 rounded-full px-7 text-base");
const TEXT_LINK =
  "font-medium text-foreground underline decoration-foreground/40 underline-offset-4 transition-colors hover:decoration-foreground";
const SECTION_TITLE =
  "font-display text-[clamp(2.25rem,1.6rem+2.6vw,4rem)] leading-[1.04] font-medium tracking-[-0.02em] text-balance";
const LEAD = "text-lg leading-7 text-muted-foreground md:text-xl md:leading-8";

/** The year in Brasília, for the footer. */
function currentYear(now = new Date()): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
  }).format(now);
}

/** A screenshot in a phone frame drawn in CSS (no image from outside the site). */
function Phone({ screen, size }: { screen: LandingScreenId; size: "large" | "small" }) {
  return (
    <div
      className={cn(
        "relative shrink-0 rounded-[2.6rem] bg-(--night-950) p-[9px] ring-1 ring-border",
        size === "large" ? "w-[min(78vw,300px)] md:w-[320px] lg:w-[340px]" : "w-[min(64vw,230px)]",
      )}
    >
      {/* The front camera, as on the phone the screenshots come from. */}
      <span
        aria-hidden="true"
        className="absolute top-[17px] left-1/2 z-10 size-[9px] -translate-x-1/2 rounded-full bg-(--night-950)"
      />
      <Image
        src={LANDING_SCREEN_IMAGES[screen]}
        alt={LANDING_SCREEN_ALT[screen]}
        sizes={
          size === "large"
            ? "(min-width: 1024px) 340px, (min-width: 768px) 320px, 78vw"
            : "(min-width: 768px) 230px, 64vw"
        }
        data-testid={`landing-screen-${screen}`}
        className="h-auto w-full rounded-[2.05rem]"
      />
    </div>
  );
}

function Header() {
  return (
    <LandingHeader>
      <div className={cn(CONTAINER, "flex h-16 items-center justify-between gap-2 md:h-20")}>
        <Link
          href="/"
          aria-label="Orçabeto, início"
          data-testid="landing-brand"
          className="shrink-0 rounded-md [&_span]:text-xl [&_span]:leading-7 [&_svg]:size-8"
        >
          <BrandLockup />
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          {/* Intent 261214 (FR4.1): on the phone the header is the signature and the theme button;
              the same two links are right below, in the opening of the page. */}
          <nav aria-label="Conta" className="hidden items-center gap-2 sm:flex">
            <Link
              href="/entrar"
              data-testid="landing-header-signin"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-10 rounded-full")}
            >
              {LANDING_CTA.signin}
            </Link>
            <Link
              href="/criar-conta"
              data-testid="landing-header-signup"
              className={cn(
                buttonVariants({ variant: "primary", size: "sm" }),
                "h-10 gap-1 rounded-full px-4",
              )}
            >
              Criar conta<span className="hidden sm:inline">grátis</span>
            </Link>
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </LandingHeader>
  );
}

function Hero() {
  return (
    <section
      aria-labelledby="landing-hero-title"
      data-testid="landing-hero"
      className="pt-8 pb-24 sm:pt-12 md:pb-32 lg:pt-16 lg:pb-40"
    >
      <div className={cn(CONTAINER, GRID, "lg:items-start")}>
        <div className="flex flex-col items-start gap-8 motion-safe:animate-in motion-safe:duration-700 motion-safe:slide-in-from-bottom-3 lg:col-span-7 lg:pt-10">
          <h1
            id="landing-hero-title"
            className="font-display text-[clamp(2.5rem,1rem+4.6vw,5.25rem)] leading-[0.98] font-medium tracking-[-0.03em] text-balance"
          >
            <span className="whitespace-nowrap">{LANDING_HERO.titleFirstWord}</span>
            {LANDING_HERO.titleBefore}
            <span className="text-accent-ink">{LANDING_HERO.titleHighlight}</span>
            {LANDING_HERO.titleAfter}
          </h1>
          <p className={cn(LEAD, "max-w-[38ch]")} data-testid="landing-hero-support">
            {LANDING_HERO.support}
          </p>
          <div className="flex flex-col items-start gap-3">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link href="/criar-conta" data-testid="landing-signup" className={CTA_LARGE}>
                {LANDING_CTA.signup}
              </Link>
              <p className="text-base text-muted-foreground">
                {LANDING_CTA.signinLead}{" "}
                <Link href="/entrar" data-testid="landing-signin" className={TEXT_LINK}>
                  {LANDING_CTA.signin}
                </Link>
              </p>
            </div>
            <p className="text-sm text-muted-foreground" data-testid="landing-microcopy">
              {LANDING_CTA.microcopy}
            </p>
          </div>
        </div>
        <div className="lg:col-span-5">
          <SplitSimulator />
        </div>
      </div>
    </section>
  );
}

function Showcase({ item, index }: { item: LandingShowcase; index: number }) {
  // The middle section has the phone on the left and the card background, edge to edge.
  const flipped = index % 2 === 1;
  const titleId = `landing-${item.feature}-title`;
  return (
    <section
      aria-labelledby={titleId}
      data-testid={`landing-feature-${item.feature}`}
      className={cn("py-24 md:py-32 lg:py-36", flipped && "bg-card text-card-foreground")}
    >
      <div className={cn(CONTAINER, GRID, "items-center")}>
        <div
          className={cn(
            "flex flex-col gap-6 lg:col-span-5 lg:row-start-1",
            flipped ? "lg:col-start-8" : "lg:col-start-1",
          )}
        >
          <h2 id={titleId} className={SECTION_TITLE}>
            {item.title}
          </h2>
          <p className={cn(LEAD, "max-w-[40ch]")}>{item.text}</p>
        </div>
        <div
          className={cn(
            "flex justify-center lg:col-span-6 lg:row-start-1",
            flipped ? "lg:col-start-1" : "lg:col-start-7",
          )}
        >
          <Phone screen={item.screen} size="large" />
        </div>
      </div>
    </section>
  );
}

function More() {
  return (
    <section
      aria-labelledby="landing-more-title"
      data-testid="landing-more"
      className="py-24 md:py-32 lg:py-36"
    >
      <div className={cn(CONTAINER, GRID, "items-center")}>
        <div className="flex flex-col gap-8 lg:col-span-7">
          <h2 id="landing-more-title" className={SECTION_TITLE}>
            {LANDING_MORE.title}
          </h2>
          <p className="font-display text-[clamp(1.5rem,1.2rem+1.1vw,2.25rem)] leading-[1.3] font-medium tracking-[-0.01em] text-muted-foreground">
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
          <Phone screen="painel" size="small" />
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
      // Foreground and background swapped: dark in the light theme, light in the dark one. The
      // focus ring follows, so it stays visible on this section.
      className="bg-foreground py-24 text-background [--ring:var(--background)] md:py-32 lg:py-40"
    >
      <div className={cn(CONTAINER, "flex flex-col gap-16 md:gap-20")}>
        <h2
          id="landing-privacy-title"
          className="max-w-[15ch] font-display text-[clamp(2.5rem,1.4rem+4vw,5rem)] leading-[1] font-medium tracking-[-0.025em] text-balance"
        >
          {LANDING_PRIVACY.title}
        </h2>
        <ul className="grid gap-10 md:grid-cols-3 md:gap-10" data-testid="landing-privacy">
          {LANDING_PRIVACY.facts.map((fact) => (
            <li
              key={fact.id}
              data-testid={`landing-privacy-${fact.id}`}
              className="flex flex-col gap-3 border-t border-background/25 pt-6"
            >
              <h3 className="font-display text-2xl leading-8 font-medium tracking-[-0.01em] md:text-[1.75rem] md:leading-9">
                {fact.title}
              </h3>
              <p className="text-base leading-7 text-background/80 md:text-lg">{fact.text}</p>
            </li>
          ))}
        </ul>
        <p className="text-base leading-7 text-background/80">
          {LANDING_PRIVACY.linksBefore}{" "}
          <Link
            href="/politica-de-privacidade"
            data-testid="landing-privacy-policy"
            className="font-medium text-background underline decoration-background/50 underline-offset-4 hover:decoration-background"
          >
            {LANDING_LINKS.privacy.toLowerCase()}
          </Link>{" "}
          {LANDING_PRIVACY.linksBetween}{" "}
          <Link
            href="/termos-de-uso"
            data-testid="landing-privacy-terms"
            className="font-medium text-background underline decoration-background/50 underline-offset-4 hover:decoration-background"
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
      className="py-24 md:py-32 lg:py-36"
    >
      <div className={cn(CONTAINER, GRID)}>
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
                  className="flex min-h-12 cursor-pointer list-none items-start justify-between gap-6 py-6 text-left font-display text-xl leading-7 font-medium tracking-[-0.01em] md:text-2xl md:leading-8 [&::-webkit-details-marker]:hidden"
                >
                  {item.question}
                  {/* A plus that turns into a minus when the answer is open. */}
                  <span aria-hidden="true" className="relative mt-1.5 size-4 shrink-0 md:mt-2">
                    <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-current" />
                    <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-current transition-transform duration-300 group-open:scale-y-0" />
                  </span>
                </summary>
                <p
                  className="max-w-[60ch] pb-7 text-base leading-7 text-muted-foreground md:text-lg md:leading-8"
                  data-testid={`landing-faq-${item.id}-answer`}
                >
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
          <div className="flex flex-col gap-2" data-testid="landing-help">
            <h3 className="font-display text-xl leading-7 font-medium">{LANDING_HELP.title}</h3>
            <p className="text-base leading-7 text-muted-foreground">
              <Link
                href="/politica-de-privacidade"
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
      className="border-t border-border py-24 md:py-32"
    >
      <div className={cn(CONTAINER, "flex flex-col items-start gap-10")}>
        <h2
          id="landing-closing-title"
          className="max-w-[14ch] font-display text-[clamp(2.5rem,1.4rem+4vw,5rem)] leading-[1] font-medium tracking-[-0.025em] text-balance"
        >
          {LANDING_CLOSING.title}
        </h2>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/criar-conta" data-testid="landing-signup-bottom" className={CTA_LARGE}>
            {LANDING_CTA.signup}
          </Link>
          <p className="text-sm text-muted-foreground">{LANDING_CTA.microcopy}</p>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const links = [
    { href: "/entrar", label: LANDING_LINKS.signin, testId: "landing-footer-signin" },
    { href: "/criar-conta", label: LANDING_LINKS.signup, testId: "landing-footer-signup" },
    {
      href: "/politica-de-privacidade",
      label: LANDING_LINKS.privacy,
      testId: "landing-footer-privacy",
    },
    { href: "/termos-de-uso", label: LANDING_LINKS.terms, testId: "landing-footer-terms" },
  ];
  return (
    <footer className="border-t border-border py-12">
      <div className={cn(CONTAINER, "flex flex-col gap-8 md:flex-row md:justify-between")}>
        <div className="flex flex-col gap-2 [&_span]:text-2xl [&_span]:leading-8 [&_svg]:size-9">
          <BrandLockup />
          <p className="text-sm text-muted-foreground">{LANDING_FOOTER.positioning}</p>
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
        {LANDING_SHOWCASE.map((item, index) => (
          <Showcase key={item.feature} item={item} index={index} />
        ))}
        <More />
        <Privacy />
        <Faq contactEmail={contactEmail} />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
