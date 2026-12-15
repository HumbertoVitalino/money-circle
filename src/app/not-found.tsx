// "Não encontrado" (intent 261214, U3; FR8.1, FR4.3, FR13.1; mockups.md "Página não encontrada"):
// the page of any address that does not exist, and of the routes that answer 404 on purpose, as
// /admin for anyone who is not an administrator. It says the same for every address, never whether
// a route exists, and Next answers it with the status 404 (and keeps it out of search engines).
// The kitten, curious, a sentence in the tone of the brand and one way back: to the Painel with a
// session, to the landing page without one. The session is read here, on the server, as the page of
// /admin does, so nothing that changes at hydration reaches a shared context; a failure to read it
// is logged by its type and leads to the start. The theme button sits at the top right.
import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { requestMeta } from "@/app/_server/request";
import { cn } from "@/lib/utils";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { errorTypeOf, writeLog } from "@/platform/log/logger";
import { BrandMascot } from "@/ui-kit/BrandMascot/BrandMascot";
import { buttonVariants } from "@/ui-kit/Button/Button";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

export const metadata: Metadata = {
  title: "Página não encontrada · Orçabeto",
  robots: { index: false, follow: false },
};

export const NOT_FOUND_TEXTS = {
  title: "Essa página não existe.",
  text: "Talvez ela tenha mudado de lugar. Vamos voltar para um caminho conhecido.",
} as const;

export const BACK_TO_PANEL = { href: "/painel", label: "Voltar para o Painel" } as const;
export const BACK_TO_START = { href: "/", label: "Ir para o início" } as const;

async function correlationId(): Promise<string> {
  try {
    return (await requestMeta()).correlationId;
  } catch {
    return randomUUID();
  }
}

/** Whether this request has a valid session; a failure to read it counts as none, and is logged. */
async function hasSession(): Promise<boolean> {
  const started = performance.now();
  try {
    return (await getIdentity(await nextCookieJar())) !== null;
  } catch (error) {
    writeLog({
      ts: new Date().toISOString(),
      level: "warn",
      correlationId: await correlationId(),
      route: "page:not-found",
      outcome: "unexpected",
      errorType: errorTypeOf(error),
      durationMs: performance.now() - started,
    });
    return false;
  }
}

export default async function NotFound() {
  const back = (await hasSession()) ? BACK_TO_PANEL : BACK_TO_START;
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-[18px] pb-12">
      <header className="flex justify-end pt-6">
        <ThemeToggle />
      </header>
      <main
        data-testid="not-found"
        className="flex flex-1 flex-col items-center justify-center gap-3 text-center"
      >
        <BrandMascot pose="curious" className="mb-2 h-auto w-48 text-accent-ink" />
        <h1 className="type-title text-foreground">{NOT_FOUND_TEXTS.title}</h1>
        <p className="max-w-[32ch] type-body text-muted-foreground">{NOT_FOUND_TEXTS.text}</p>
        <Link
          href={back.href}
          data-testid="not-found-back"
          className={cn(buttonVariants({ variant: "accent" }), "mt-4 h-11 px-6")}
        >
          {back.label}
        </Link>
      </main>
    </div>
  );
}
