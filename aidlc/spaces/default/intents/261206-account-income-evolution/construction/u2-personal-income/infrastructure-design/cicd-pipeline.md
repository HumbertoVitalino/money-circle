# Pipeline de entrega — U2 (ajuste do mês e entrada avulsa)

**Entradas:**
- `reliability-design.md` e `observability-design.md` de U2;
- o pipeline de U1;
- `team.md` (Way of Working e Deployment);
- `.github/workflows/ci.yml` e `.github/workflows/deliver.yml`;
- a resposta Q2 dos requisitos não funcionais de U2 (sem backup).

Os dois fluxos não mudam de forma. U2 acrescenta testes ao `npm run verify` e uma passagem à conferência de homologação.

## Caminho de U2

1. **Branch:** `feature/slice-1-core`, a mesma de U1. O PR #6, da fatia fina, entra antes em `develop`. U2 é commitada nessa branch ao fim da unidade aprovada, separando os registros da intenção (`chore(aidlc)`), o código e os testes (`feat(income)`) e a operação (`docs(operacao)`).
2. **CI (`ci.yml`, verificação `ci`)** em cada push do segundo PR da fatia 1: `npm run db:start` e `npm run verify`. Entram aqui os testes de U2:
   - RLS das tabelas novas, os privilégios por coluna e o catálogo depois de todas as migrações (NFR2.8, NFR2.10, NFR2.13);
   - `app.my_month_split_targets`: o que ela nunca devolve e as recusas (NFR2.9);
   - a exclusão de conta com ajustes e avulsas (NFR2.11, NFR3.11);
   - a prontidão com renda zero em `month_split` e no congelamento (D-01);
   - o salvar tudo ou nada, o salvar em paralelo com o congelamento, as avulsas repetidas e o encerramento de fonte (NFR3.8 a NFR3.12);
   - o desempenho com 100 medidas, o plano com volume de fundo e a contagem de instruções e travas (NFR1.10 a NFR1.18);
   - a migração sobre os dados de U1 e do zero, e as assinaturas (NFR10.4);
   - a equivalência TypeScript/SQL (NFR8.6);
   - ponta a ponta com o axe e o teclado (NFR6.2).
3. **Sem backup antes do merge** (Q2): a migração não apaga dados.
4. **Merge do segundo PR da fatia 1 em `develop`** (U2, U3 e U4 juntas), por você, com merge commit. Dispara o `deliver.yml`:
   - **migrar:** `supabase db push` aplica a migração de U2;
   - **publicar:** Vercel com `--environment=preview`;
   - **conferir:** os passos de hoje.
5. **Conferência de homologação:** `e2e/homologacao/entrega.spec.ts` ganha, na passagem só de leitura de Perfil > Rendimentos, a conferência de que a seção "Entradas do mês" aparece com o mês atual. Ela não abre R4 para salvar e não grava nada. A conta de teste fixa não precisa ter fontes.
6. **Sua conferência manual** em homologação: ajustar um mês, voltar ao padrão, lançar e excluir uma avulsa, e ver a Divisão de duas contas suas mudar no mês aberto.
7. **Produção:** nada vai para `main` antes do fim da fatia 4.

## Etapas e o que bloqueia

| Etapa | Bloqueia | Verificação |
|---|---|---|
| CI do segundo PR da fatia 1 | Merge em `develop` | `ci` |
| Migrar, publicar e conferir | Promoção para `main` | `entrega-homologacao` |
| Sua conferência manual | Fim da fatia 1 | Sua aprovação |

## Volta atrás

- **Código:** Instant Rollback ou Promote da publicação anterior na Vercel. O código de U1 ignora as tabelas novas e continua chamando as mesmas assinaturas, então voltar o código funciona.
- **Banco:** a prontidão com renda zero e a soma com ajustes ficam no banco depois da volta do código. Se for preciso desfazer, isso se faz com uma migração nova (`team.md`, Deployment).
- `docs/operacao/volta-atras.md` ganha a seção "Migração dos ajustes e avulsas (U2)" (NFR10.5).

## Segredos

Nenhum segredo novo. A conferência de homologação usa os que já existem (`E2E_TEST_EMAIL` e `E2E_TEST_PASSWORD`).
