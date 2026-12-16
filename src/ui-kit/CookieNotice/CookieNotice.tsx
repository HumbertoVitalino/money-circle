"use client";

// Intent 261211 (FR5.1 to FR5.5): the cookie notice, a band at the foot of every page until the
// person taps "Aceitar". It is not modal: the page stays readable and usable, the notice is a
// labelled region reachable by the keyboard and the screen reader. It sits above the bottom
// navigation bar and publishes its height in `--cookie-notice-offset`, which joins
// `--bottom-nav-offset` (src/app/globals.css), so the (+), the toast, the sticky footers and the
// landing page's sticky bar move up and are never covered. The root layout mounts it only when the
// `cookie_consent` cookie has no choice for the current version (needsNotice), so who accepted
// never sees it flash. The choice lives only in this browser. Intent 261214, U3 (interaction-spec.md,
// "Aviso de cookies e camadas fixas"): a card with the rounded top corners of the brand, on its
// named layer, between the bar and the (+) (`--layer-cookie-notice`).
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  COOKIE_CONSENT_COOKIE,
  COOKIE_CONSENT_MAX_AGE,
  COOKIE_NOTICE_VERSION,
  cookieSummaryByCategory,
  serializeConsent,
} from "@/account/domain/cookie-consent";
import { Button } from "@/ui-kit/Button/Button";

export const COOKIE_NOTICE_OFFSET_PROPERTY = "--cookie-notice-offset";

const LIST = new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" });

/** The `cookie_consent` cookie for this choice: whole site, one year, Lax, Secure over https. */
export function consentCookieString(secure: boolean): string {
  const value = serializeConsent(COOKIE_NOTICE_VERSION, ["necessary"]);
  return [
    `${COOKIE_CONSENT_COOKIE}=${value}`,
    "Path=/",
    `Max-Age=${COOKIE_CONSENT_MAX_AGE}`,
    "SameSite=Lax",
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}

export function CookieNotice() {
  const [open, setOpen] = useState(true);
  const region = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = region.current;
    if (!open || !element) return;
    const body = document.body;
    const publish = () =>
      body.style.setProperty(COOKIE_NOTICE_OFFSET_PROPERTY, `${element.offsetHeight}px`);
    publish();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(publish);
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      body.style.removeProperty(COOKIE_NOTICE_OFFSET_PROPERTY);
    };
  }, [open]);

  if (!open) return null;

  const accept = () => {
    document.cookie = consentCookieString(window.location.protocol === "https:");
    setOpen(false);
  };

  return (
    // A <section> with a name is a landmark region (role="region").
    <section
      ref={region}
      aria-label="Aviso de cookies"
      data-testid="cookie-notice"
      className="fixed inset-x-0 bottom-[var(--nav-bar-height,0px)] z-(--layer-cookie-notice) rounded-t-card border-t border-border bg-card text-card-foreground"
    >
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-3 px-5 py-4 sm:px-6 md:flex-row md:items-center md:gap-6">
        <div className="flex flex-col gap-1 type-caption">
          <p data-testid="cookie-notice-text">
            O Orçabeto usa só cookies necessários: para manter você conectado, lembrar o tema e
            abrir convites. Não usamos cookies de medição nem de anúncios.
          </p>
          <ul className="text-muted-foreground" data-testid="cookie-notice-categories">
            {cookieSummaryByCategory().map((group) => (
              <li key={group.category}>
                <strong className="font-bold text-foreground">{group.label}:</strong>{" "}
                {LIST.format(group.cookies)}.
              </li>
            ))}
          </ul>
          <p>
            <Link
              href="/politica-de-privacidade#cookies"
              data-testid="cookie-notice-more"
              className="font-bold text-accent-ink underline underline-offset-4"
            >
              Saiba mais<span className="sr-only"> sobre os cookies</span>
            </Link>
          </p>
        </div>
        <Button
          onClick={accept}
          data-testid="cookie-accept"
          className="h-11 shrink-0 self-stretch px-6 md:self-center"
        >
          Aceitar
        </Button>
      </div>
    </section>
  );
}
