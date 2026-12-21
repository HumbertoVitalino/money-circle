// Request proxy (Next.js 16 `proxy`, formerly `middleware`): runs on the server before every
// page, action and route (security-design §1, observability-design.md).
// 1. Generates the correlation id and returns it in the response header (NFR13.2).
// 2. Refuses data-changing requests from another origin with 403 and no effect (NFR14.2).
// 3. Validates the session and refreshes it near expiry, rewriting the cookies (NFR14.1).
// 4. Sends protected pages without a valid session to "Entrar".
//
// U7 (security-design §2, §9; BR21.4, BR21.12), for the pages that need a session:
// a. the 30 idle days come first, before any token refresh: a signed `session_meta` older than
//    720 h signs out on this device, clears the cookies and goes to "Entrar";
// b. without a valid cookie for this session, one query reads the latest acceptance and the
//    cookie is written (lu = now: the request itself is a use of the session);
// c. accepted versions other than the current ones send the pages to "Antes de começar"; Server
//    Actions go through with `x-acceptance-pending`, so the action refuses without effect and the
//    screen keeps what was typed (BR21.22); other writes get 403;
// d. the cookie is rewritten with lu = now at most once an hour.
import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import {
  decideSessionMeta,
  initialLastUse,
  isIdleExpired,
  readSessionMeta,
  type SessionMeta,
  signSessionMeta,
  verifySessionMeta,
} from "@/account/domain/session-meta";
import { currentVersions } from "@/account/legal/catalog";
import { inviteCodeFrom } from "@/app/convite/invite-cookie";
import { latestAcceptanceFor } from "@/app/_server/account-use-cases";
import { entryLanding } from "@/app/_server/entry-landing";
import { ACCEPTANCE_PENDING_HEADER, CORRELATION_HEADER } from "@/app/_server/request";
import {
  clearSessionCookies,
  type CookieJar,
  sessionMetaValue,
  writeSessionMeta,
} from "@/platform/auth/cookies";
import { type Identity, identityFromClient, type PersonSession } from "@/platform/auth/identity";
import { createAuthClient } from "@/platform/auth/supabase-server";
import { isSessionRevoked } from "@/platform/db/errors";
import { isSafeMethod, isSameOrigin } from "@/platform/http/origin";

// U4 adds the edit screen "/lancamentos/<id>" (T6); U5 the summary "/resumo" (T7); U6 the split
// "/divisao" (T8). The export, POST /perfil/exportar, is under "/perfil". U7 adds
// "/perfil/privacidade", under "/perfil". These pages need the acceptance of the current versions.
// Intent 261206, U4: the panel "/painel" (with "/painel/gastos"), "/pendencias" and the welcome
// "/boas-vindas", which comes after the acceptance (BR2.2).
const PROTECTED_PREFIXES = [
  "/painel",
  "/pendencias",
  "/boas-vindas",
  "/inicio",
  "/perfil",
  "/membros",
  "/lancamentos",
  "/resumo",
  "/divisao",
  // Intent 261206, U7 (BR3.2): R14, the VR/VA benefits, also after the acceptance.
  "/vr-va",
  // Intent 261213 (FR1.1, FR3.1): Cartões (with "/cartoes/<id>/fatura"), Investimentos and the
  // administrator's panel; the panel itself answers 404 to anyone outside private.admin.
  "/cartoes",
  "/investimentos",
  "/admin",
];

/** U7: pages that need a session but not the acceptance (F3 itself and the recovery's F5). */
export const BEFORE_YOU_START_PATH = "/antes-de-comecar";
const SESSION_ONLY_PATHS = [BEFORE_YOU_START_PATH, "/nova-senha"];

export interface ProxyDeps {
  identityOf: (jar: CookieJar) => Promise<Identity | null>;
  latestAcceptance: (
    session: PersonSession,
  ) => Promise<{ policyVersion: string; termsVersion: string } | null>;
  /** signOut({ scope: 'local' }) of this device; best effort, the cookies are cleared anyway. */
  signOutLocal: (jar: CookieJar) => Promise<void>;
  secret: () => string | undefined;
  now: () => Date;
}

const defaultDeps: ProxyDeps = {
  identityOf: (jar) => identityFromClient(createAuthClient(jar)),
  latestAcceptance: latestAcceptanceFor,
  signOutLocal: async (jar) => {
    await createAuthClient(jar).auth.signOut({ scope: "local" });
  },
  secret: () => process.env.SESSION_META_SECRET,
  now: () => new Date(),
};

function matches(path: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  return handleProxy(request, defaultDeps);
}

export async function handleProxy(request: NextRequest, deps: ProxyDeps): Promise<NextResponse> {
  const correlationId = randomUUID();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(CORRELATION_HEADER, correlationId);
  // Only the proxy says whether the acceptance is pending; never the browser.
  requestHeaders.delete(ACCEPTANCE_PENDING_HEADER);

  if (!isSafeMethod(request.method) && !isSameOrigin(request.headers.get("origin"))) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: { [CORRELATION_HEADER]: correlationId, "Cache-Control": "no-store" },
    });
  }

  const pending: { name: string; value: string; options: Record<string, unknown> }[] = [];
  const jar: CookieJar = {
    getAll: () => request.cookies.getAll().map(({ name, value }) => ({ name, value })),
    set(name, value, options) {
      if (value === "" || options.maxAge === 0) request.cookies.delete(name);
      else request.cookies.set(name, value);
      pending.push({ name, value, options: options as Record<string, unknown> });
    },
  };

  const path = request.nextUrl.pathname;
  const needsAcceptance = matches(path, PROTECTED_PREFIXES);
  const needsSession = needsAcceptance || matches(path, SESSION_ONLY_PATHS);
  const finish = (response: NextResponse): NextResponse => {
    for (const cookie of pending) {
      response.cookies.set({ name: cookie.name, value: cookie.value, ...cookie.options });
    }
    if (pending.length > 0) response.headers.set("Cache-Control", "private, no-store");
    response.headers.set(CORRELATION_HEADER, correlationId);
    return response;
  };
  const toSignIn = () => finish(NextResponse.redirect(new URL("/entrar", request.url)));
  const endHere = async () => {
    try {
      await deps.signOutLocal(jar);
    } catch {
      // The session may already be gone in the provider; the cookies go anyway.
    }
    clearSessionCookies(jar);
    return toSignIn();
  };

  const now = deps.now();
  // (a) BR21.12, before the token is validated, so an idle session is never refreshed.
  if (needsSession) {
    const unverified = verifySessionMeta(sessionMetaValue(jar), deps.secret());
    if (unverified && isIdleExpired(unverified, now)) return endHere();
  }

  let identity: Identity | null = null;
  if (!path.startsWith("/api/")) {
    try {
      identity = await deps.identityOf(jar);
    } catch {
      identity = null;
    }
  }

  if (needsSession && !identity) return toSignIn();

  if (needsSession && identity) {
    const secret = deps.secret();
    let meta: SessionMeta | null = readSessionMeta(
      sessionMetaValue(jar),
      identity.sessionId,
      secret,
    );
    let changed = false;
    if (!meta) {
      // (b) One query per session (or per lost cookie), never per request.
      try {
        const latest = await deps.latestAcceptance(identity);
        meta = {
          sid: identity.sessionId,
          pv: latest?.policyVersion ?? null,
          tv: latest?.termsVersion ?? null,
          lu: initialLastUse(null, now),
        };
        changed = true;
      } catch (error) {
        if (isSessionRevoked(error)) {
          clearSessionCookies(jar);
          return toSignIn();
        }
        // The database is unavailable: the page itself answers with its error state.
        meta = null;
      }
    }

    if (meta) {
      const decision = decideSessionMeta(meta, now, currentVersions(now));
      if (decision.expired) return endHere();
      if (decision.rewrite) {
        meta = { ...meta, lu: now.getTime() };
        changed = true;
      }
      if (changed) writeSessionMeta(jar, signSessionMeta(meta, secret));

      // (c) BR21.4.
      if (needsAcceptance && decision.acceptancePending) {
        if (isSafeMethod(request.method)) {
          return finish(NextResponse.redirect(new URL(BEFORE_YOU_START_PATH, request.url)));
        }
        if (!request.headers.has("next-action")) {
          return finish(
            new NextResponse("Forbidden", {
              status: 403,
              headers: { "Cache-Control": "no-store" },
            }),
          );
        }
        requestHeaders.set(ACCEPTANCE_PENDING_HEADER, "1");
      }
      if (
        path === BEFORE_YOU_START_PATH &&
        !decision.acceptancePending &&
        isSafeMethod(request.method)
      ) {
        // Intent 261220 (FR4.2): the open invitation, or the panel (intent 261206, U4), which opens
        // the guided steps when they apply.
        const landing = entryLanding({
          acceptancePending: false,
          hasInvite: inviteCodeFrom(jar) !== null,
        });
        return finish(NextResponse.redirect(new URL(landing, request.url)));
      }
    }
  }

  requestHeaders.set("cookie", request.cookies.toString());
  return finish(NextResponse.next({ request: { headers: requestHeaders } }));
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|woff2?)$).*)",
  ],
};
