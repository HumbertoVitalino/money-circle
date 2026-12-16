# Rastreabilidade final: ajustes antes da primeira subida e painel administrativo

**Veredito: passou.** Os 28 requisitos (FR e NFR) estão construídos e conferidos. Nenhum ficou descoberto, e nenhum foi passado de uma unidade para outra, porque esta entrega não tem unidades.

Fonte: `aidlc engine sensor-traceability --stage build-and-test` (execução 2).

| ID | Coberto | Etapa | Arquivo principal |
| --- | --- | --- | --- |
| FR1.1 | sim | code-generation | `src/proxy.ts` |
| FR1.2 | sim | code-generation | `e2e/admin/protected-routes.spec.ts` |
| FR2.1 | sim | code-generation | `supabase/migrations/20261213120000_admin_insights.sql` |
| FR2.2 | sim | code-generation | `docs/operacao/admin.md` |
| FR2.3 | sim | code-generation | `tests/integration/admin/admin-insights.test.ts` |
| FR3.1 | sim | code-generation | `src/app/(app)/admin/page.tsx` |
| FR3.2 | sim | code-generation | `src/app/_landing/public-routes.ts` |
| FR3.3 | sim | code-generation | `tests/integration/admin/admin-insights.test.ts` |
| FR3.4 | sim | code-generation | `supabase/migrations/20261213120000_admin_insights.sql` |
| FR3.5 | sim | code-generation | `supabase/migrations/20261213120000_admin_insights.sql` |
| FR3.6 | sim | code-generation | `supabase/migrations/20261213120000_admin_insights.sql` |
| FR3.7 | sim | code-generation | `src/admin-insights/domain/metrics.ts` |
| FR3.8 | sim | code-generation | `src/app/(app)/admin/AdminPanel.tsx` |
| FR4.1 | sim | code-generation | `supabase/migrations/20261213120000_admin_insights.sql` |
| FR4.2 | sim | code-generation | `tests/integration/admin/admin-insights.test.ts` |
| FR4.3 | sim | code-generation | `tests/integration/admin/admin-insights.test.ts` |
| FR4.4 | sim | code-generation | `supabase/migrations/20261213120000_admin_insights.sql` |
| FR5.1 | sim | code-generation | `src/app/_landing/landing-content.ts` |
| FR5.2 | sim | code-generation | `src/app/_landing/landing-content.ts` |
| FR5.3 | sim | code-generation | `src/app/_landing/LandingPage.test.tsx` |
| FR6.1 | sim | code-generation | `src/app/(app)/perfil/AccountItems.tsx` |
| FR6.2 | sim | code-generation | `src/app/(app)/perfil/AccountItems.test.tsx` |
| NFR1 | sim | code-generation | `src/admin-insights/infrastructure/admin-insights-repository.ts` |
| NFR2 | sim | code-generation | `tests/integration/admin/admin-insights.test.ts` |
| NFR3 | sim | code-generation | `tests/integration/admin/admin-insights.test.ts` |
| NFR4 | sim | code-generation | `src/admin-insights/domain/format.ts` |
| NFR5 | sim | code-generation | `e2e/admin/admin.spec.ts` |
| NFR6 | sim | code-generation | `supabase/migrations/20261213120000_admin_insights.sql` |

Os testes que o Loop-back 1 ajustou e o `backup.md` também sustentam o NFR5 e o NFR6. Eles estão listados em `../code-generation/code-summary.md`, seção "Loop-back 1".
