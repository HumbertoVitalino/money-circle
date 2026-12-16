// "Privacidade e dados" (F7.3, BR21.14): the links of the current texts, "Você aceitou em
// DD/MM/AAAA" with the versions, the data subject's rights, the request email from the
// environment and "Respondemos em até 15 dias". Intent 261214, U4 (FR6.1): one card per subject,
// the reading font in the texts and the links in the dark apricot.
import Link from "next/link";
import type { PrivacyView } from "@/account/application/read-privacy";
import { INLINE_LINK } from "@/ui-kit/Button/Button";

const DATE = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Sao_Paulo",
});

export const DATA_SUBJECT_RIGHTS = [
  "Saber quais dados guardamos e receber uma cópia deles (no Perfil, em Exportar meus dados).",
  "Corrigir dados incompletos ou desatualizados.",
  "Excluir a sua conta e os seus dados (no Perfil, em Excluir minha conta).",
  "Revogar o aceite: como o Orçabeto não funciona sem ele, isso é feito excluindo a conta.",
] as const;

const CARD = "flex flex-col gap-3 rounded-card bg-card p-4";

export function PrivacyScreen({ view }: { view: PrivacyView }) {
  return (
    <div className="flex flex-col gap-4" data-testid="privacy-screen">
      <section aria-labelledby="privacy-texts" className={CARD}>
        <h2 id="privacy-texts" className="type-section">
          Textos em vigor
        </h2>
        <ul className="flex flex-col gap-2">
          {view.documents.map((document) => (
            <li key={document.kind}>
              <Link
                href={document.href}
                className={INLINE_LINK}
                data-testid={`privacy-link-${document.kind}`}
              >
                {document.title}
              </Link>{" "}
              <span className="type-caption text-muted-foreground">
                (versão {document.version})
              </span>
            </li>
          ))}
        </ul>
        <p className="type-body" data-testid="privacy-accepted">
          {view.latest
            ? `Você aceitou em ${DATE.format(view.latest.acceptedAt)} a política na versão ${view.latest.policyVersion} e os termos na versão ${view.latest.termsVersion}.`
            : "Ainda não há aceite registrado."}
        </p>
      </section>

      <section aria-labelledby="privacy-rights" className={CARD}>
        <h2 id="privacy-rights" className="type-section">
          Os seus direitos
        </h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 type-body">
          {DATA_SUBJECT_RIGHTS.map((right) => (
            <li key={right}>{right}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="privacy-requests" className={CARD}>
        <h2 id="privacy-requests" className="type-section">
          Pedidos
        </h2>
        {view.contactEmail ? (
          <p className="type-body" data-testid="privacy-contact">
            Escreva para{" "}
            <a href={`mailto:${view.contactEmail}`} className={`${INLINE_LINK} break-words`}>
              {view.contactEmail}
            </a>
            .
          </p>
        ) : null}
        <p className="type-body" data-testid="privacy-answer-days">
          Respondemos em até {view.answerDays} dias.
        </p>
      </section>
    </div>
  );
}
