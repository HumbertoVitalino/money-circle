// "Privacidade e dados" (F7.3, BR21.14): the links of the current texts, "Você aceitou em
// DD/MM/AAAA" with the versions, the data subject's rights, the request email from the
// environment and "Respondemos em até 15 dias".
import Link from "next/link";
import type { PrivacyView } from "@/account/application/read-privacy";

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

export function PrivacyScreen({ view }: { view: PrivacyView }) {
  return (
    <div className="flex flex-col gap-6" data-testid="privacy-screen">
      <section aria-labelledby="privacy-texts" className="rounded-lg bg-card px-4 py-3">
        <h2 id="privacy-texts" className="text-base font-semibold">
          Textos em vigor
        </h2>
        <ul className="mt-2 flex flex-col gap-2">
          {view.documents.map((document) => (
            <li key={document.kind}>
              <Link
                href={document.href}
                className="font-semibold text-primary underline underline-offset-4"
                data-testid={`privacy-link-${document.kind}`}
              >
                {document.title}
              </Link>{" "}
              <span className="text-sm text-muted-foreground">(versão {document.version})</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[15px]" data-testid="privacy-accepted">
          {view.latest
            ? `Você aceitou em ${DATE.format(view.latest.acceptedAt)} a política na versão ${view.latest.policyVersion} e os termos na versão ${view.latest.termsVersion}.`
            : "Ainda não há aceite registrado."}
        </p>
      </section>

      <section aria-labelledby="privacy-rights" className="rounded-lg bg-card px-4 py-3">
        <h2 id="privacy-rights" className="text-base font-semibold">
          Os seus direitos
        </h2>
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[15px]">
          {DATA_SUBJECT_RIGHTS.map((right) => (
            <li key={right}>{right}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="privacy-requests" className="rounded-lg bg-card px-4 py-3">
        <h2 id="privacy-requests" className="text-base font-semibold">
          Pedidos
        </h2>
        {view.contactEmail ? (
          <p className="mt-2 text-[15px]" data-testid="privacy-contact">
            Escreva para{" "}
            <a
              href={`mailto:${view.contactEmail}`}
              className="font-semibold text-primary underline underline-offset-4"
            >
              {view.contactEmail}
            </a>
            .
          </p>
        ) : null}
        <p className="mt-2 text-[15px]" data-testid="privacy-answer-days">
          Respondemos em até {view.answerDays} dias.
        </p>
      </section>
    </div>
  );
}
