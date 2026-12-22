# Rastreio final: onboarding guiado

Gerado de `aidlc engine sensor-traceability --stage build-and-test`. Trabalho sem unidades (escopo express): tudo foi construído na Code Generation.

**Veredito: passou.** Os 40 IDs estão cobertos: 39 construídos e 1 `N/A`. Não há ID descoberto nem repassado.

| ID | Situação | Etapa | Arquivo |
| --- | --- | --- | --- |
| FR1.1 | coberto | code-generation | `src/onboarding/domain/first-steps.ts` |
| FR1.2 | coberto | code-generation | `src/app/boas-vindas/GuidedSteps.tsx` |
| FR1.3 | coberto | code-generation | `src/app/boas-vindas/GuidedSteps.tsx` |
| FR1.4 | coberto | code-generation | `src/ui-kit/SplitExplanation/SplitExplanation.tsx` |
| FR1.5 | coberto | code-generation | `src/app/boas-vindas/GuidedSteps.tsx` |
| FR1.6 | coberto | code-generation | `src/onboarding/domain/guided-flow.ts` |
| FR1.7 | coberto | code-generation | `src/app/boas-vindas/GuidedSteps.tsx` |
| FR2.1 | coberto | code-generation | `src/app/boas-vindas/GuidedSteps.tsx` |
| FR2.2 | coberto | code-generation | `src/app/boas-vindas/GuidedSteps.tsx` |
| FR2.3 | coberto | code-generation | `src/app/(app)/inicio/InviteHere.tsx` |
| FR3.1 | coberto | code-generation | `src/app/(app)/invite/InviteForm.tsx` |
| FR3.2 | coberto | code-generation | `src/app/(app)/invite/share-invitation.ts` |
| FR3.3 | coberto | code-generation | `src/organizers/domain/invitation-share.ts` |
| FR3.4 | coberto | code-generation | `tests/integration/u3/server.test.ts` |
| FR3.5 | coberto | code-generation | `src/app/(app)/invite/InviteSent.tsx` |
| FR3.6 | coberto | code-generation | `src/app/(app)/invite/InviteSent.tsx` |
| FR3.7 | coberto | code-generation | `src/app/(app)/membros/MembersScreen.tsx` |
| FR4.1 | coberto | code-generation | `src/app/convite/InvitationWelcome.tsx` |
| FR4.2 | coberto | code-generation | `src/app/_server/entry-landing.ts` |
| FR4.3 | coberto | code-generation | `src/app/boas-vindas/organizador/JoinedScreen.tsx` |
| FR4.4 | coberto | code-generation | `src/onboarding/domain/first-steps.ts` |
| FR4.5 | coberto | code-generation | `src/app/convite/SwitchAccount.tsx` |
| FR4.6 | coberto | code-generation | `src/organizers/infrastructure/invitation-mailer.ts` |
| FR4.7 | coberto | code-generation | `src/app/convite/InvitationNotice.tsx` |
| FR5.1 | coberto | code-generation | `src/ui-kit/FirstStepsCard/FirstStepsCard.tsx` |
| FR5.2 | coberto | code-generation | `src/onboarding/domain/first-steps.ts` |
| FR5.3 | coberto | code-generation | `src/ui-kit/FirstStepsCard/FirstStepsList.tsx` |
| FR5.4 | coberto | code-generation | `supabase/migrations/20261220182135_onboarding_first_steps.sql` |
| FR5.5 | coberto | code-generation | `src/onboarding/domain/first-steps.ts` |
| FR5.6 | coberto | code-generation | `src/ui-kit/FirstStepsCard/FirstStepsCard.tsx` |
| FR6.1 | coberto | code-generation | `src/app/(app)/inicio/InviteHere.tsx` |
| FR6.2 | coberto | code-generation | `src/app/(app)/divisao/SplitScreen.tsx` |
| FR6.3 | coberto | code-generation | `src/ui-kit/SplitExplanation/SplitExplanation.tsx` |
| FR6.4 | coberto | code-generation | `src/app/(app)/messages.ts` |
| NFR1 | coberto | code-generation | `e2e/onboarding/onboarding.spec.ts` (Chromium; não rodou nesta etapa) |
| NFR2 | coberto | code-generation | `tests/integration/onboarding/functions.test.ts` (não rodou nesta etapa) |
| NFR3 | coberto | code-generation | `e2e/onboarding/onboarding.spec.ts` (Chromium com axe; não rodou nesta etapa) |
| NFR4 | coberto | code-generation | `src/app/auth/google/google.test.ts` |
| NFR5 | coberto | code-generation | `e2e/homologacao/entrega.spec.ts` (roda em homologação, depois do merge) |
| NFR6 | N/A | code-generation | Validação com 3 duplas em homologação, feita por você; roteiro em `docs/operacao/liberacao.md` |

## Achados

- Nenhum ID descoberto.
- NFR1, NFR2 e NFR3 têm testes, mas eles não rodaram nesta etapa, por falta de memória. Ficam com o `ci` do pull request (`test-results.md`).
